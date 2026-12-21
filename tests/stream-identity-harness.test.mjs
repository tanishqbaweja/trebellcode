// A relay harness's reasoning and command output with their offsets (docs/ui-spec/15-wire.md WIRE-STREAM-02, WIRE-HELLO-01 c,
// WIRE-RESUME-01, WIRE-READ-01 b), on the real relay with a scripted ACP harness (Cursor's): a window whose hello switches streamIdentity
// on gets each reasoning and output delta with the offset it starts at, while a classic window and a window that takes the timeline
// alone get them as before; a window that resumes the thread mid-thought gets the open run of thought with its text so far, and then
// every later character once; trebell/item/read gives a running command's output so far and a completed command's whole stored output.
import test from "node:test";
import assert from "node:assert/strict";
import { frameIssues } from "../src/ui-protocol/index.mjs";
import { acpRelay, scriptedAcp, select } from "./fixtures/scripted-acp.mjs";
import { EVERY_FEATURE, TIMELINE_ALONE, catchUp, openWindow } from "./fixtures/timeline-window.mjs";

const CURSOR={initialize:{protocolVersion:1,agentCapabilities:{loadSession:true}},sessionNew:{sessionId:"cursor-session",configOptions:[select("mode","mode","agent",["agent","plan","ask"]),select("model","model","default",[["default","Auto"]])]}};
const step=update=>({update});
// A thought in two pieces, the second counting an emoji as two code units, and a command's output in three, the last a Chinese name.
// The harness waits after the first piece of each, so a window can resume and read while the thought and the command are open.
const THOUGHT=["Looking at ","the folder 🎉."],OUTPUT=["a.js\n","b.js\n","行.js\n"],REPLY="Three files.";
const run=(sessionUpdate,status,rawOutput)=>step({sessionUpdate,toolCallId:"run-ls",title:"ls",kind:"execute",status,rawOutput});
const SCENARIO={...CURSOR,prompts:[{steps:[
  step({sessionUpdate:"agent_thought_chunk",content:{type:"text",text:THOUGHT[0]}}),
  {wait:2500},
  step({sessionUpdate:"agent_thought_chunk",content:{type:"text",text:THOUGHT[1]}}),
  run("tool_call","in_progress",OUTPUT[0]),
  {wait:2500},
  run("tool_call_update","in_progress",OUTPUT[0]+OUTPUT[1]),
  run("tool_call_update","completed",OUTPUT.join("")),
  step({sessionUpdate:"agent_message_chunk",content:{type:"text",text:REPLY}}),
]}]};
const isDelta=method=>method==="item/reasoning/textDelta"||method==="item/commandExecution/outputDelta";

test("a harness's reasoning and command output reach a window that takes streamIdentity with their offsets, a resume mid-thought gives the open thought, and a read gives a running and a completed command's output",{timeout:60_000},async t=>{
  const fx=await scriptedAcp(t,SCENARIO),{rpc,next,url,ws}=await acpRelay(t,"cursor",fx);
  const classicFrames=[];ws.on("message",raw=>{const message=JSON.parse(String(raw));if(message.method)classicFrames.push(message)});
  const identity=await openWindow(url,EVERY_FEATURE),timeline=await openWindow(url,TIMELINE_ALONE),windows=[identity,timeline];
  t.after(()=>{for(const window of windows)window.close()});
  assert.ok(identity.hello.features.includes("streamIdentity"),"the window takes stream identity: "+JSON.stringify(identity.hello));
  const thread=(await rpc("thread/start",{cwd:fx.root,approvalPolicy:"on-request",sandbox:"workspace-write"})).thread;
  const completed=next(message=>message.method==="turn/completed");
  const {turn:{id:turnId}}=await rpc("turn/start",{threadId:thread.id,input:[{type:"text",text:"List the folder"}]});
  const threadId=thread.id;

  // Mid-thought: a window that resumes the thread gets the open run of thought with its text so far, and reads it alone open.
  const thoughtStart=await identity.waitFor(frame=>frame.method==="item/reasoning/textDelta"),reasoning=thoughtStart.params.itemId;
  const resumed=await openWindow(url,EVERY_FEATURE);windows.push(resumed);
  const resume=resumed.send("thread/resume",{threadId,excludeTurns:true}),atThought=await resume.answer;
  assert.deepEqual(frameIssues({id:resume.id,result:atThought},{from:"server",method:"thread/resume"}),[],JSON.stringify(atThought));
  assert.deepEqual(atThought.liveTurn.items.map(item=>item.id),[`user-${turnId}`,reasoning]);
  const startedAtMs=identity.frames().find(frame=>frame.method==="item/started"&&frame.params.item.id===reasoning).params.startedAtMs;
  assert.deepEqual(atThought.liveTurn.items[1],{type:"reasoning",id:reasoning,summary:[],content:[THOUGHT[0]],startedAtMs});
  assert.deepEqual(await resumed.request("trebell/item/read",{threadId,turnId,itemId:reasoning}),{item:{type:"reasoning",id:reasoning,summary:[],content:[THOUGHT[0]],startedAtMs},open:true,turnStatus:"inProgress"});
  // Mid-command: its output so far, open, the deltas after it going on from its length (WIRE-READ-01).
  await identity.waitFor(frame=>frame.method==="item/commandExecution/outputDelta");
  const running=await resumed.request("trebell/item/read",{threadId,turnId,itemId:"run-ls"});
  assert.deepEqual([running.open,running.turnStatus,running.item.type,running.item.status,running.item.aggregatedOutput],[true,"inProgress","commandExecution","inProgress",OUTPUT[0]]);
  await completed;await Promise.all([identity,timeline,resumed].map(window=>window.waitFor(frame=>frame.method==="turn/completed")));

  // The deltas: with their offsets for the window that takes streamIdentity, as before for the others (WIRE-HELLO-01 c).
  const deltas=frames=>frames.filter(frame=>isDelta(frame.method)&&frame.params.turnId===turnId);
  const classic=deltas(classicFrames);
  assert.deepEqual(classic.map(frame=>frame.params),[
    {threadId,turnId,itemId:reasoning,delta:THOUGHT[0],contentIndex:0},{threadId,turnId,itemId:reasoning,delta:THOUGHT[1],contentIndex:0},
    ...OUTPUT.map(delta=>({threadId,turnId,itemId:"run-ls",delta})),
  ]);
  assert.deepEqual(deltas(timeline.frames()),classic,"a window that takes the timeline alone gets no offset it did not get before");
  const offsets=[0,THOUGHT[0].length,0,OUTPUT[0].length,OUTPUT[0].length+OUTPUT[1].length];
  assert.deepEqual(deltas(identity.frames()),classic.map((frame,index)=>({method:frame.method,params:{...frame.params,offset:offsets[index]}})));
  for(const frame of deltas(identity.frames()))assert.deepEqual(frameIssues(frame,{from:"server"}),[],JSON.stringify(frame));
  // Every other frame of the turn is the classic window's.
  const others=frames=>frames.filter(frame=>!isDelta(frame.method)&&frame.params?.turnId===turnId);
  assert.deepEqual(others(identity.frames()),others(classicFrames));

  // The window that resumed built the thought and the command's output from the answer and the frames after it, every character once.
  const {outcomes,completions}=catchUp(resumed,resume.id,turnId);
  assert.deepEqual(outcomes.filter(({outcome})=>outcome!=="append"&&outcome!=="drop"),[],"no delta needs a read");
  for(const [id,text] of [[reasoning,THOUGHT.join("")],["run-ls",OUTPUT.join("")]]){
    const ends=completions.filter(completion=>completion.id===id);assert.equal(ends.length,1,id);
    assert.deepEqual([ends[0].held,ends[0].text],[text,text],id);
  }
  // Once it completed, a command's read gives its whole stored output (WIRE-READ-01 b), and the thought is no longer open.
  const done=await resumed.request("trebell/item/read",{threadId,turnId,itemId:"run-ls"});
  assert.deepEqual([done.open,done.turnStatus,done.item.status,done.item.aggregatedOutput],[false,"completed","completed",OUTPUT.join("")]);
  assert.deepEqual(await resumed.request("trebell/item/read",{threadId,turnId,itemId:reasoning}),{item:{type:"reasoning",id:reasoning,summary:[],content:[THOUGHT.join("")]},open:false,turnStatus:"completed"});
});
