// A Claude Code conversation the person goes on with in a terminal (docs/ui-spec/15-wire.md WIRE-CLAUDE-02): its messages and its name, read
// from the file Claude Code keeps through its own SDK, and Trebell's name for the thread in that file. No Claude Code runs: the scripted
// one answers for it and writes what the real one writes.
import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { addedOutside } from "../src/claude-sessions.mjs";
import { frameIssues } from "../src/ui-protocol/index.mjs";
import { ClaudeRecordMarks } from "../src/claude-record-marks.mjs";
import { claudeRecord, typedCommand } from "./fixtures/claude-record.mjs";
import { asking, harnessWorld } from "./fixtures/harness-world.mjs";

const slow={timeout:60_000},wait=(ms=0)=>new Promise(resolve=>setTimeout(resolve,ms));
async function until(check,what){for(let tries=0;tries<400;tries++){const found=await check();if(found)return found;await wait(10)}assert.fail(`${what} did not come`)}
const said=turn=>turn.items.filter(item=>["userMessage","agentMessage","textSegment"].includes(item.type)).map(item=>item.text??item.content[0].text);
async function world(t,{answer,result,...options}={}){
  const record=claudeRecord({answer,result}),world=await harnessWorld(t,"claude",{...record.options,...options});await record.keep(world);const window=await world.open(asking(["claude"]));
  return Object.assign(world,{
    ...record,window,session:threadId=>world.store.get(threadId).providerSessionId,seen:threadId=>new ClaudeRecordMarks(world.store.path).of(threadId),
    say:async(id,target,patch)=>{const {threadId,turnId}=await world.send(window,world.draft(id,target,patch));await world.ended(window,turnId);return {threadId,turnId}},
    turns:async(threadId,from=window)=>(await from.request("thread/turns/list",{threadId,limit:20,itemsView:"full",sortDirection:"asc"})).data,
    view:threadId=>window.request("trebell/thread/view",{threadId}),
  });
}

test("WIRE-CLAUDE-02, CONV-HISTORY-03: messages sent in a terminal are a thread's newest turns as it opens, once, and the next message goes to a Claude Code that has them",slow,async t=>{
  const w=await world(t),{threadId}=await w.say("m-1",w.project),id=w.session(threadId),at=Date.now();
  await w.view(threadId);const frames=w.window.frames.length;await w.view(threadId);assert.equal(w.window.frames.length,frames,"a conversation as it was left brings nothing");
  const [asked]=await w.write(id,[
    ["user","And the docs?"],["assistant",[{type:"text",text:"I read them."},{type:"tool_use",id:"tool-1",name:"Bash",input:{command:"ls"}}]],["user",[{type:"tool_result",tool_use_id:"tool-1",content:"README.md"}]],["assistant","The docs are done."],
    ["user",typedCommand("model","opus")],["user","<local-command-stdout>Set model to opus</local-command-stdout>"],["user",typedCommand("review","the parser")],["assistant","The parser is fine."],
  ],{at});
  await w.view(threadId);const turns=await w.turns(threadId),[own,docs,review]=turns;
  assert.deepEqual(turns.map(said),[["Check parser.js","Done 1."],["And the docs?","I read them.","The docs are done."],["/review the parser","The parser is fine."]]);
  assert.deepEqual([docs.id,docs.status,docs.startedAtMs,docs.durationMs,review.startedAtMs],[`outside-${asked}`,"completed",at,3,at+6]);
  assert.deepEqual(turns.map(turn=>turn.items.filter(item=>item.type==="notice").map(item=>item.title)),[[],["This message and the one after it were sent in Claude Code, outside Trebell Code."],[]]);
  const told=w.window.frames.slice(frames).filter(frame=>frame.method==="turn/completed");assert.deepEqual(told.map(frame=>frame.params.turn.id),[docs.id,review.id]);assert.deepEqual(told[0].params.turn.items,docs.items);
  for(const frame of w.window.frames)assert.deepEqual(frameIssues(frame,{from:"server"}),[],JSON.stringify(frame).slice(0,600));
  // Nothing new since: neither a frame nor another read of the whole conversation. The rest of that last answer joins its turn.
  const reads=w.reads.length;await w.view(threadId);assert.deepEqual([w.reads.length,(await w.turns(threadId)).length],[reads,3]);
  assert.equal(w.stand.calls[0].closed,true,"the Claude Code that rested has none of it");const next=await w.say("m-2",{threadId});
  assert.deepEqual([w.stand.calls.length,w.stand.calls[1].options.resume],[2,id]);assert.deepEqual((await w.turns(threadId)).map(turn=>turn.id),[own.id,docs.id,review.id,next.turnId]);
});

test("WIRE-CLAUDE-02: messages sent in a terminal while a thread is open are in it before its next message, and a classic window reads the thread anew",slow,async t=>{
  const w=await world(t),classic=await w.open(null),{threadId}=await w.say("m-1",w.project),id=w.session(threadId);await w.write(id,[["user","Said in a terminal"],["assistant","Heard there."]]);
  const {turnId}=await w.say("m-2",{threadId});assert.deepEqual((await w.turns(threadId)).map(said),[["Check parser.js","Done 1."],["Said in a terminal","Heard there."],["Check parser.js","Done 2."]]);
  assert.deepEqual([w.stand.calls.length,w.stand.calls[1].options.resume],[2,id]);
  const order=classic.frames.filter(frame=>["thread/reverted","turn/started"].includes(frame.method)).map(frame=>frame.params.turn?.id??frame.method);assert.deepEqual(order.slice(-2),["thread/reverted",turnId]);
  assert.equal(classic.frames.some(frame=>String(frame.params?.turn?.id).startsWith("outside-")),false);assert.deepEqual((await classic.request("thread/resume",{threadId})).thread.turns.map(said).length,3);
});

test("WIRE-CLAUDE-02, USAGE-COUNT-01 f, P-182: what a conversation used in a terminal counts for no turn here, also where Claude Code goes on with it at totals that hold it",slow,async t=>{
  const totals=[[100,10,.02],[900_200,90_020,5.04],[900_300,90_030,5.06]],model="claude-opus-5-5";
  const w=await world(t,{result:({at})=>{const [inputTokens,outputTokens,costUSD]=totals[at-1];return {total_cost_usd:costUSD,usage:{input_tokens:100,output_tokens:10},modelUsage:{[model]:{inputTokens,outputTokens,cacheReadInputTokens:0,cacheCreationInputTokens:0,costUSD}}}}});
  const {threadId}=await w.say("m-1",w.project);assert.equal(w.state.claudeTotals(threadId).costUSD,.02);
  await w.write(w.session(threadId),[["user","Said in a terminal"],["assistant","Heard there."]]);await w.say("m-2",{threadId});await w.say("m-3",{threadId});
  assert.deepEqual(w.state.usage({days:1}).records.map(({usage,cost})=>[usage.totalTokens,cost&&Math.round(cost.amount*1000)]).reverse(),[[110,20],[110,null],[110,20]]);assert.equal(w.state.claudeTotals(threadId).costUSD,5.06);
});

test("WIRE-CLAUDE-02: a Claude Code that works in the background goes on, and what was said in a terminal comes once it is done",slow,async t=>{
  const w=await world(t),{threadId}=await w.say("m-1",w.project),id=w.session(threadId),tasks=list=>w.stand.calls[0].emit({type:"system",subtype:"background_tasks_changed",tasks:list});
  tasks([{task_id:"bg-1",description:"npm run dev"}]);await w.window.waitFor(frame=>frame.params?.item?.id==="bg-1");await w.write(id,[["user","Said in a terminal"],["assistant","Heard there."]]);
  await w.view(threadId);assert.deepEqual([w.stand.calls[0].closed,(await w.turns(threadId)).length],[false,1]);
  tasks([]);await w.window.waitFor(frame=>frame.params?.item?.id==="bg-1"&&frame.params.item.status==="completed");await w.view(threadId);assert.deepEqual([w.stand.calls[0].closed,(await w.turns(threadId)).length],[true,2]);
});

test("WIRE-CLAUDE-02: a message Trebell sent is known from the moment it goes, so a turn cut off by a restart never comes back as a terminal's",slow,async t=>{
  const gate=Promise.withResolvers(),w=await world(t,{answer:({at})=>at===2?gate.promise:undefined}),{threadId}=await w.say("m-1",w.project);
  const {turnId}=await w.send(w.window,w.draft("m-2",{threadId}));await until(()=>w.stand.calls[0].inputs.length===2,"the second message");assert.equal(w.seen(threadId).sent,w.stand.calls[0].inputs[1].uuid);gate.resolve();await w.ended(w.window,turnId);
  const message=(type,uuid,text,at,more={})=>({type,uuid,message:{role:type,content:text},timestamp:new Date(at).toISOString(),parent_tool_use_id:null,...more}),ids=Array.from({length:8},()=>randomUUID()),at=1_766_600_000_000;
  const turn=(id,start,more)=>({id,status:"completed",startedAtMs:start,startedAt:Math.floor(start/1000),completedAt:Math.floor(start/1000)+5,items:[{type:"userMessage",id:`user-${id}`,content:[{type:"text",text:"Ask"}]}],...more});
  const chain=[message("user",ids[0],"One",at),message("assistant",ids[1],"First.",at+1_000),message("user",ids[2],"Two",at+60_000),message("assistant",ids[3],"Half of it",at+61_000)],first=turn("tu-1",at,{providerUserMessageId:ids[0],providerMessageId:ids[1]}),cut=turn("tu-2",at+60_000,{status:"interrupted",completedAt:Math.floor(at/1000)+9_000});
  const outside=[message("user",ids[4],"[Request interrupted by user]",at+62_000),message("user",ids[5],"Go on",at+120_000),message("assistant",ids[6],"Gone on.",at+121_000)];
  // Trebell started again much later, and the person had gone on in a terminal before that.
  const known=addedOutside([...chain,...outside],[first,cut],ids[2]);assert.deepEqual([known.replies,known.turns.map(said)],[[],[["Go on","Gone on."]]]);assert.deepEqual(addedOutside(chain,[first,cut],ids[2]),{turns:[],replies:[]});
  // A turn from before Trebell kept the id of its message: nothing it can have said comes back.
  assert.deepEqual(addedOutside([...chain,...outside],[first,cut]),{turns:[],replies:[]});
  // Of a conversation Trebell knows nothing of, and of one with no turn, nothing is said to be a terminal's.
  assert.deepEqual(addedOutside(outside,[first]),{turns:[],replies:[]});assert.deepEqual(addedOutside(chain,[]),{turns:[],replies:[]});
  // After a compaction the conversation begins with its summary: what was said later is new.
  const summary=message("user",ids[7],"This session is being continued",at+90_000,{is_meta:true,isCompactSummary:true});assert.deepEqual(addedOutside([summary,...outside.slice(1)],[first]).turns.map(said),[["Go on","Gone on."]]);
  // An answer still being written as the thread was looked at ends in its own turn.
  const [begun]=addedOutside([...chain.slice(0,2),message("user",ids[5],"Go on",at+120_000)],[first]).turns,rest=addedOutside([...chain.slice(0,2),...outside.slice(1)],[first,begun]);assert.deepEqual([rest.turns,rest.replies.map(item=>item.text)],[[],["Gone on."]]);
});

test("WIRE-CLAUDE-02, LAYOUT-HEADER-01: a thread's name goes to Claude Code's list, also from a profile with its own settings folder, and a name given in a terminal is the thread's",slow,async t=>{
  const w=await world(t),{threadId}=await w.say("m-1",w.project),id=w.session(threadId),set=name=>w.window.request("thread/name/set",{threadId,name}),own=()=>w.store.get(threadId).name;
  await set("Fix the offsets");await until(async()=>(await w.names(id)).length===1,"the name in Claude Code's list");assert.deepEqual(await w.names(id),["Fix the offsets"]);
  await w.view(threadId);assert.equal(own(),"Fix the offsets");await w.name(id,"Offsets, from a terminal");await w.view(threadId);assert.equal(own(),"Offsets, from a terminal");
  assert.deepEqual(w.window.frames.filter(frame=>frame.method==="thread/name/updated").map(frame=>frame.params.name),["Fix the offsets","Offsets, from a terminal"]);
  await set("Offsets, done");await until(async()=>(await w.names(id)).length===3,"the third name");await w.view(threadId);await w.say("m-2",{threadId});await w.view(threadId);
  assert.deepEqual([own(),await w.names(id)],["Offsets, done",["Fix the offsets","Offsets, from a terminal","Offsets, done"]],"neither name goes back and forth");assert.deepEqual([w.reads.length<=2,w.stand.calls.length],[true,1],"a name costs no read of the messages and no new Claude Code");
});

test("WIRE-CLAUDE-02: a thread named before Claude Code has written its conversation gives it the name once the first turn has ended, and one named before Trebell did this keeps its name",slow,async t=>{
  const gate=Promise.withResolvers(),w=await world(t,{answer:()=>gate.promise}),{threadId,turnId}=await w.send(w.window,w.draft("m-1",w.project));await until(()=>w.stand.calls[0]?.inputs.length===1,"the message");
  await w.window.request("thread/name/set",{threadId,name:"Named early"});await until(()=>w.seen(threadId).untold===true,"the name to wait");gate.resolve();await w.ended(w.window,turnId);
  const id=w.session(threadId);await until(()=>w.seen(threadId).untold===false,"the name to be told");assert.deepEqual(await w.names(id),["Named early"]);
  // An older thread: Trebell never saw which name its conversation has. Which of the two came later cannot be told.
  const old=w.store.create({runtime:"claude",cwd:w.cwd,providerSessionId:randomUUID(),name:"Named long ago",providerMeta:{runtimeInstanceId:w.profile}}),name=()=>w.store.get(old.id).name;w.store.update(old.id,{runtimeInstanceId:w.profile});
  await w.write(old.providerSessionId,[["user","Said long ago"],["assistant","Answered."]]);await w.name(old.providerSessionId,"Another name");await w.view(old.id);assert.equal(name(),"Named long ago");
  await w.name(old.providerSessionId,"Named later");await w.view(old.id);assert.equal(name(),"Named later");
  // What the server notes of it reaches no window, and goes with the thread.
  assert.equal(JSON.stringify(w.window.frames).includes("untold"),false);assert.ok(w.seen(old.id));await w.window.request("thread/delete",{threadId:old.id});assert.equal(w.seen(old.id),null);
});
