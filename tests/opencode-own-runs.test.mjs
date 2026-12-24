// What OpenCode does by itself (docs/ui-spec/15-wire.md WIRE-OPENCODE-01), through the relay: the turn a subagent's report or another window's
// message starts, work that goes on in the background, a message sent while a command runs, and OpenCode's own commands. OpenCode 2 and 1.x
// are each a stand-in that answers and tells its events as that version does.
import test from "node:test";
import assert from "node:assert/strict";
import { frameIssues } from "../src/ui-protocol/index.mjs";
import { asking, harnessWorld } from "./fixtures/harness-world.mjs";

const slow={timeout:60_000},MAIN="ses_main",CHILD="ses_child",wait=(ms=0)=>new Promise(resolve=>setTimeout(resolve,ms));
async function until(check,what){for(let tries=0;tries<600;tries++){const found=await check();if(found)return found;await wait(10)}assert.fail(`${what} did not come`)}
const said=turn=>turn.items.filter(item=>["userMessage","agentMessage","textSegment"].includes(item.type)).map(item=>item.text??item.content[0].text);
async function world(t,options){
  const w=await harnessWorld(t,"opencode",options),window=await w.open({...asking(["opencode"]),answers:["item/tool/requestApproval"]}),{fake}=w.stand;
  return Object.assign(w,{
    window,fake,
    say:async(id,target,patch)=>{const {threadId,turnId}=await w.send(window,w.draft(id,target,patch));return {threadId,turnId,turn:await w.ended(window,turnId)}},
    turns:async threadId=>(await window.request("thread/turns/list",{threadId,limit:20,itemsView:"full",sortDirection:"asc"})).data,
    /** The turn that begins after these, and how it ends. */
    begun:async(...known)=>(await window.waitFor(frame=>frame.method==="turn/started"&&!known.includes(frame.params.turn.id))).params.turn.id,
    clean(){for(const frame of window.frames)assert.deepEqual(frameIssues(frame,{from:"server"}),[],JSON.stringify(frame).slice(0,600))},
  });
}

// ---- OpenCode 2
const event=(fake,type,data={},sessionID=MAIN)=>fake.emit({type:`session.${type}`,data:{sessionID,...data}});
const text=(fake,words,id)=>{event(fake,"step.started",{assistantMessageID:id});event(fake,"text.delta",{assistantMessageID:id,ordinal:0,delta:words})};
const done=(fake,words,id)=>{fake.messages.push({id,type:"assistant",content:[{type:"text",text:words}]});text(fake,words,id);event(fake,"execution.succeeded")};
const answers=({fake,reply,sessionID,id,emit})=>{const words=`Done with ${id}.`;reply(words);emit({type:"session.text.delta",data:{sessionID,assistantMessageID:"msg_assistant_1",ordinal:0,delta:words}});emit({type:"session.execution.succeeded",data:{sessionID}});void fake};
/** OpenCode 2 begins a run by itself, as it says so: item is what it took in, a subagent's report or another window's message. */
function begins(fake,id,item){
  fake.active.add(MAIN);fake.messages.push({id,type:item.type,...item.payload});
  event(fake,"inbox.enqueued",{inboxID:id,item:{delivery:"steer",...item}});event(fake,"execution.started");event(fake,"inbox.delivered",{inboxID:id});
}
const report={type:"synthetic",payload:{text:"<subagent id=\"ses_child\" state=\"completed\">Two problems.</subagent>"}};

test("WIRE-OPENCODE-01 a: what OpenCode 2 does when a subagent reports back is a turn of its own, with its reply and its approval, in every window and after a reopen",slow,async t=>{
  const w=await world(t,{version:2,onPrompt:answers}),other=await w.open(asking(["opencode"])),{threadId,turnId}=await w.say("m-1",w.project);
  begins(w.fake,"msg_report",report);text(w.fake,"The reviewer found two problems. ","msg_a2");const own=await w.begun(turnId);
  w.fake.emit({type:"permission.asked",data:{id:"per_1",sessionID:MAIN,action:"shell",resources:["npm test"],save:[],metadata:{command:"npm test"}}});
  const card=await until(()=>w.window.asked.find(request=>request.method==="item/tool/requestApproval"),"the approval");assert.deepEqual([card.params.threadId,(await w.turns(threadId)).at(-1).id,(await w.turns(threadId)).at(-1).status],[threadId,own,"inProgress"]);
  w.window.reply(card.id,{decision:"accept"});await until(()=>w.fake.called("POST /api/session/ses_main/permission/per_1/reply").length,"the answer to reach OpenCode");
  w.fake.messages.push({id:"msg_a2",type:"assistant",content:[{type:"text",text:"The reviewer found two problems. Both are fixed."}]});event(w.fake,"text.delta",{assistantMessageID:"msg_a2",ordinal:0,delta:"Both are fixed."});event(w.fake,"execution.succeeded");
  for(const window of [w.window,other]){const turn=await w.ended(window,own);assert.deepEqual([turn.status,said(turn)],["completed",["The reviewer found two problems. Both are fixed."]])}
  assert.deepEqual((await w.turns(threadId)).map(turn=>[turn.id,turn.status]),[[turnId,"completed"],[own,"completed"]]);
  const next=await w.say("m-2",{threadId});assert.equal(next.turn.status,"completed");w.clean();
});

test("WIRE-OPENCODE-01 b: a message another window of OpenCode 2 wrote is the message of its own turn, and Trebell's own messages are never taken for one",slow,async t=>{
  const w=await world(t,{version:2,onPrompt:turn=>{const {fake,id,body}=turn;event(fake,"inbox.enqueued",{inboxID:id,item:{type:"user",delivery:"steer",payload:{text:body.text}}});event(fake,"execution.started");event(fake,"inbox.delivered",{inboxID:id});answers(turn)}});
  const {threadId,turnId,turn}=await w.say("m-1",w.project);assert.deepEqual(said(turn),["Check parser.js","Done with msg_user_1."]);
  begins(w.fake,"msg_theirs",{type:"user",payload:{text:"And the docs?"}});done(w.fake,"The docs are fine.","msg_a2");
  const own=await w.begun(turnId);assert.deepEqual(said(await w.ended(w.window,own)),["And the docs?","The docs are fine."]);assert.deepEqual((await w.turns(threadId)).map(said),[["Check parser.js","Done with msg_user_1."],["And the docs?","The docs are fine."]]);
  const next=await w.say("m-2",{threadId});assert.deepEqual([(await w.turns(threadId)).length,next.turn.status],[3,"completed"]);w.clean();
});

test("WIRE-OPENCODE-01: a compaction the person asked for starts no turn, and Stop ends a turn OpenCode began",slow,async t=>{
  const w=await world(t,{version:2,onPrompt:answers,server:{routes:{"POST /api/session/ses_main/compact":({send})=>send(200,{data:{id:"msg_c"}})}}}),{threadId,turnId}=await w.say("m-1",w.project);
  await w.window.request("thread/compact/start",{threadId});event(w.fake,"execution.started");event(w.fake,"compaction.started",{reason:"manual"});event(w.fake,"compaction.ended",{reason:"manual"});event(w.fake,"execution.succeeded");
  begins(w.fake,"msg_report",report);text(w.fake,"Looking at it.","msg_a2");const own=await w.begun(turnId);assert.equal((await w.turns(threadId)).length,2);
  await w.window.request("turn/interrupt",{threadId,turnId:own});const turn=await w.ended(w.window,own);assert.deepEqual([turn.status,said(turn)],["cancelled",["Looking at it."]]);w.clean();
});

test("WIRE-OPENCODE-01 c: a message sent as OpenCode goes on by itself ends that turn with what it said, and goes on with the rest in its own",slow,async t=>{
  const w=await world(t,{version:2,onPrompt:turn=>turn.id==="msg_user_1"?answers(turn):done(turn.fake,"Tabs it is.","msg_a3")}),{threadId,turnId}=await w.say("m-1",w.project),classic=await w.open(null);w.state.updateSettings({agentRuntime:"opencode"});
  begins(w.fake,"msg_report",report);text(w.fake,"Two problems.","msg_a2");const own=await w.begun(turnId);
  const {turn:{id}}=await w.window.request("turn/start",{threadId,input:[{type:"text",text:"Use tabs"}]});assert.deepEqual([(await w.ended(w.window,own)).status,(await w.ended(w.window,id)).status],["completed","completed"]);
  assert.deepEqual((await w.turns(threadId)).slice(1).map(said),[["Two problems."],["Use tabs","Tabs it is."]]);assert.ok(classic.frames.some(frame=>frame.method==="turn/completed"&&frame.params.turn.id===own));w.clean();
});

for(const [kind,ids,ends] of [
  ["subagent",{metadata:{sessionID:CHILD},content:[{type:"text",text:"Started."}]},(fake,failed)=>{fake.active.delete(CHILD);event(fake,failed?"execution.failed":"execution.succeeded",failed?{error:{type:"unknown",message:"Out of credit"}}:{},CHILD)}],
  ["shell",{metadata:{},content:[{type:"text",text:"Moved to the background as sh_1."}]},(fake,failed)=>fake.emit({type:"shell.exited",data:{id:"sh_1",status:"exited",exit:failed?1:0}})],
])for(const failed of [false,true])test(`WIRE-OPENCODE-01 d, CONV-STEP-03 e: a ${kind} OpenCode 2 runs in the background reads as running through its turn's end, the next turn and a reopen, until it ${failed?"fails":"is done"}`,slow,async t=>{
  const w=await world(t,{version:2,server:{sessions:{[CHILD]:{id:CHILD,parentID:MAIN}},routes:{"GET /api/shell":({send})=>send(200,{data:[{id:"sh_1",status:"running"}]})}},onPrompt:turn=>{
    const {fake,id}=turn;if(id!=="msg_user_1")return answers(turn);fake.active.add(CHILD);
    event(fake,"tool.input.started",{id:"call_1",name:kind});event(fake,"tool.called",{id:"call_1",input:{description:"Review the parser",command:"npm run dev"}});event(fake,"tool.success",{id:"call_1",...ids});
    // Its own steps stay out of the thread, and so does a retry of its request.
    event(fake,"tool.input.started",{id:"call_inner",name:"read"},CHILD);event(fake,"tool.success",{id:"call_inner",content:[{type:"text",text:"file"}]},CHILD);answers(turn);
  }}),{threadId,turnId}=await w.say("m-1",w.project),row=async()=>(await w.turns(threadId)).find(turn=>turn.id===turnId).items.find(item=>item.id==="call_1"),state=item=>[item.status,item.stillRunning===true];
  assert.deepEqual(state(await row()),["inProgress",true]);await w.say("m-2",{threadId});assert.deepEqual(state(await row()),["inProgress",true]);
  ends(w.fake,failed);const ended=await w.window.waitFor(frame=>frame.method==="item/completed"&&frame.params.item.id==="call_1");assert.deepEqual([ended.params.turnId,ended.params.item.status],[turnId,failed?"failed":"completed"]);
  assert.deepEqual(state(await row()),[failed?"failed":"completed",false]);assert.equal((await w.turns(threadId)).flatMap(turn=>turn.items).some(item=>item.id==="call_inner"),kind==="shell");w.clean();
});

test("COMPOSER-FOLLOW-01 g, WIRE-OPENCODE-01: a message into an OpenCode 2 turn sends what the turn waits on to the background, and goes all the same to an OpenCode that cannot",slow,async t=>{
  for(const able of [true,false]){
    const w=await world(t,{version:2,settings:{followUpMode:"steer"},server:{routes:able?{"POST /api/session/ses_main/background":({send})=>send(204)}:{}},onPrompt:turn=>{if(turn.body.delivery==="steer")answers(turn)}});
    const {threadId,turnId}=await w.send(w.window,w.draft("m-1",w.project));await until(()=>w.fake.prompts().length===1,"the message");await w.window.request("turn/steer",{threadId,expectedTurnId:turnId,input:[{type:"text",text:"Use tabs"}]});await w.ended(w.window,turnId);
    const order=w.fake.calls.map(call=>call.key).filter(key=>/\/(?:prompt|background)$/.test(key)).map(key=>key.split("/").at(-1));assert.deepEqual(order,["prompt","prompt","background"]);assert.equal((await w.turns(threadId)).length,1);
  }
});

// ---- OpenCode's own commands
const listed=[{name:"git/commit",description:"Commit"},{name:"init"}],commands={"GET /api/command":({send})=>send(200,{data:listed})};
test("WIRE-OPENCODE-01 e, COMPOSER-SLASH-01: OpenCode 2 runs its own command, also one from a folder, with the text after it, and the turn ends with the command, whether or not it asks the model",slow,async t=>{
  let asks=true;const w=await world(t,{version:2,onPrompt:answers,server:{routes:{...commands,"POST /api/session/ses_main/command":({send,active,messages})=>{
    if(asks){active.add(MAIN);messages.push({id:"msg_cmd",type:"user",text:"Commit the work"});event(w.fake,"execution.started")}
    send(204);if(asks)setTimeout(()=>done(w.fake,"Committed.","msg_a1"),30);
  }}}}),sent=()=>w.fake.called("POST /api/session/ses_main/command").map(call=>call.body);
  const {threadId,turn}=await w.say("m-1",w.project,{text:"/git/commit the docs too"});assert.deepEqual([sent(),turn.status,said(turn)],[[{name:"git/commit",text:"the docs too"}],"completed",["/git/commit the docs too","Committed."]]);
  asks=false;const silent=await w.say("m-2",{threadId},{text:"/init"});assert.deepEqual([sent()[1],silent.turn.status,said(silent.turn)],[{name:"init",text:""},"completed",["/init"]]);
  // A path is no command, nor is a name OpenCode does not list.
  assert.deepEqual(w.fake.prompts(),[]);await w.say("m-3",{threadId},{text:"/src/parser.js drops quotes"});assert.equal(sent().length,2);assert.match(w.fake.prompts()[0].text,/\/src\/parser\.js drops quotes$/);w.clean();
});

test("WIRE-OPENCODE-01 e: Stop ends a turn whose OpenCode 2 command has not answered, and a command OpenCode refuses fails its turn with the reason",slow,async t=>{
  let refuse=false;const w=await world(t,{version:2,server:{routes:{...commands,"POST /api/session/ses_main/command":({send})=>{if(refuse)send(500,{_tag:"CommandExecutionError",command:"init",message:"The command's script failed: exit 2"})}}}});
  const {threadId,turnId}=await w.send(w.window,w.draft("m-1",w.project,{text:"/init"}));await until(()=>w.fake.called("POST /api/session/ses_main/command").length,"the command");
  await w.window.request("turn/interrupt",{threadId,turnId});assert.equal((await w.ended(w.window,turnId)).status,"cancelled");
  refuse=true;const {turn}=await w.say("m-2",{threadId},{text:"/init"});assert.equal(turn.status,"failed");assert.match(turn.error.message,/The command's script failed: exit 2/);
});

// ---- OpenCode 1.x
const status=(fake,type,sessionID=MAIN)=>fake.emit({type:"session.status",properties:{sessionID,status:{type}}});
const message=(fake,id,role)=>fake.emit({type:"message.updated",properties:{sessionID:MAIN,info:{id,sessionID:MAIN,role}}});
const part=(fake,messageID,value)=>fake.emit({type:"message.part.updated",properties:{sessionID:MAIN,part:{id:`prt_${messageID}`,sessionID:MAIN,messageID,type:"text",...value}}});
test("WIRE-OPENCODE-01 a, b: what OpenCode 1.x does by itself is a turn of its own too, with another window's message, and what OpenCode adds to a message is not shown as one",slow,async t=>{
  const w=await world(t,{onPrompt:async({fake})=>{status(fake,"busy");await wait(20);status(fake,"idle");return "Checked."}}),{threadId,turnId}=await w.say("m-1",w.project);
  status(w.fake,"busy");message(w.fake,"msg_z1","user");part(w.fake,"msg_z1",{text:"<task state=\"completed\">Two problems.</task>",synthetic:true});message(w.fake,"msg_z2","assistant");part(w.fake,"msg_z2",{text:"The reviewer found two problems."});status(w.fake,"idle");
  const own=await w.begun(turnId);assert.deepEqual(said(await w.ended(w.window,own)),["The reviewer found two problems."]);
  status(w.fake,"busy");message(w.fake,"msg_z3","user");part(w.fake,"msg_z3",{text:"And the docs?"});message(w.fake,"msg_z4","assistant");part(w.fake,"msg_z4",{text:"The docs are fine."});status(w.fake,"idle");
  const theirs=await w.begun(turnId,own);assert.deepEqual(said(await w.ended(w.window,theirs)),["And the docs?","The docs are fine."]);
  const next=await w.say("m-2",{threadId});assert.deepEqual([next.turn.status,(await w.turns(threadId)).length],["completed",4]);w.clean();
});

test("WIRE-OPENCODE-01 d: an OpenCode 1.x subagent in the background reads as running until its session is done",slow,async t=>{
  let busy=true;const w=await world(t,{server:{routes:{"GET /session/status":({json})=>json(200,busy?{[CHILD]:{type:"busy"}}:{})}},onPrompt:async({part:sends})=>{
    sends({type:"tool",tool:"task",callID:"call_1",state:{status:"completed",input:{description:"Review the parser"},title:"Review the parser",output:"Started.",metadata:{sessionId:CHILD}}});await wait(50);return "A reviewer is on it.";
  }}),{threadId,turnId}=await w.say("m-1",w.project),row=async()=>(await w.turns(threadId)).find(turn=>turn.id===turnId).items.find(item=>item.id==="call_1");
  const running=await until(row,"the call");assert.deepEqual([running.status,running.stillRunning],["inProgress",true]);busy=false;status(w.fake,"idle",CHILD);
  await w.window.waitFor(frame=>frame.method==="item/completed"&&frame.params.item.id==="call_1");assert.equal((await row()).status,"completed");w.clean();
});
