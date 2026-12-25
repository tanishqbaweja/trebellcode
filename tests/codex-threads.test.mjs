// Codex threads for the new UI, the whole way through the real server (docs/ui-spec/15-wire.md WIRE-CODEX-01 to WIRE-CODEX-03): a window on the
// agent socket, the server that follows the thread, the Codex relay with its rules, and a stand-in Codex in processes of its own. Trebell
// Native is the app's harness throughout.
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { readdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { clean, codexWorld, SUBMIT, texts, until } from "./fixtures/codex-world.mjs";
import { nextHello } from "./fixtures/next-window.mjs";
import { frameIssues } from "../src/ui-protocol/index.mjs";

const world=(t,...given)=>codexWorld(end=>t.after(end),...given);
const slow={timeout:90_000};
const framesOf=(window,threadId)=>window.frames.filter(frame=>frame.params?.threadId===threadId&&!frame.method.startsWith("trebell/submission/")).map(frame=>frame.method);
const asked=(window,method="item/tool/requestApproval")=>until(()=>window.asked.find(request=>request.method===method&&!request.seen),"the window to be asked "+method).then(request=>{request.seen=true;return request});

test("WIRE-CODEX-01, WIRE-SUBMIT-01: a first message starts a Codex thread in its own harness, and its thoughts, text, command, edit, plan and answer arrive live, in order, and read the same afterwards",slow,async t=>{
  const w=await world(t,{steps:[{think:["Look first","Then fix"]},{say:"I read the parser.",phase:"commentary"},{plan:[["Read","completed"],["Fix","inProgress"]]},{run:"npm test",trusted:true,output:"1 failed\n"},{edit:"parser.js"},{plan:[["Read","completed"],["Fix","completed"]]},{usage:1200},{say:"Fixed the offsets."}]});
  const window=await w.open();assert.deepEqual([window.hello.relayThreads,window.hello.harnessSends],[["codex"].concat(window.hello.relayThreads.slice(1)),["codex"]]);
  await window.request("trebell/threads/list",{});
  const sent=await w.send(window,w.draft("m-1",w.project,{permissionMode:"edits"})),{threadId,turnId}=sent;assert.equal(sent.state,"done",JSON.stringify(sent));
  const turn=await w.ended(window,turnId);
  assert.deepEqual([turn.status,turn.model,turn.modelLabel,turn.permissionProfile],["completed","gpt-6-astra","GPT-6-ASTRA","edits"]);
  assert.deepEqual(turn.items.map(item=>[item.type,item.phase??item.status??null]),[["userMessage",null],["reasoning",null],["textSegment","commentary"],["commandExecution","completed"],["fileChange","completed"],["textSegment","final"]]);
  assert.deepEqual([turn.items[0].content,turn.items[0].clientId],[[{type:"text",text:"Check parser.js"}],"m-1"]);assert.deepEqual(turn.items[1].content,["Look first","Then fix"]);
  assert.deepEqual(turn.plan.steps.map(step=>step.status),["completed","completed"]);assert.equal(turn.plan.afterItemId,turn.items[2].id);
  const order=framesOf(window,threadId);assert.deepEqual([order.indexOf("turn/started")<order.indexOf("item/started"),order.indexOf("item/started")<order.indexOf("item/reasoning/textDelta"),order.indexOf("item/reasoning/textDelta")<order.indexOf("item/agentMessage/delta"),order.lastIndexOf("item/completed")<order.indexOf("turn/completed")],[true,true,true,true]);
  // What a window that opens the thread later reads is what this one saw.
  const page=await window.request("thread/turns/list",{threadId,limit:5,sortDirection:"desc",itemsView:"full"});
  assert.deepEqual([page.data[0].items,page.data[0].plan.steps,page.data[0].model,page.data[0].modelLabel,page.data[0].permissionProfile],[turn.items,turn.plan.steps,"gpt-6-astra","GPT-6-ASTRA","edits"]);
  const {thread,liveTurn}=await window.request("trebell/thread/view",{threadId});
  assert.deepEqual([liveTurn,thread.runtime,thread.preview,thread.model,thread.providerMeta.permissionProfile,thread.status.type,thread.tokenUsage.last.inputTokens],[undefined,"codex","Check parser.js","gpt-6-astra","edits","idle",1200]);
  const record=(await window.request("trebell/threads/list",{})).threads.find(item=>item.id===threadId);
  assert.deepEqual([record.harness,record.title,record.run,record.project.path,record.unseen],["codex","Check parser.js","idle",w.cwd,"finished"]);
  // Codex was asked in its own words, and nothing of Trebell's own reached it.
  const [started]=await w.requests("thread/start"),[first]=await w.requests("turn/start");
  assert.deepEqual([started.params.approvalPolicy,started.params.sandbox,started.params.model],["untrusted","workspace-write","gpt-6-astra"]);
  assert.deepEqual([first.params.clientUserMessageId,first.params.effort,first.params.collaborationMode.mode,first.params.sandboxPolicy.type],["m-1","medium","default","workspaceWrite"]);
  assert.equal(JSON.stringify(await w.requests()).includes("_trebell"),false);assert.equal((await w.api("/api/bootstrap")).agentRuntime,"native");
  clean(window,frameIssues);
});

test("WIRE-CODEX-01: opening a Codex thread that rests starts nothing: it is read from one app-server for all, page by page",slow,async t=>{
  const w=await world(t,{steps:[{say:"One."}]}),window=await w.open(),ids=[];
  for(const [index,words] of ["First","Second"].entries()){const sent=await w.send(window,w.draft(`m-${index}`,w.project,{text:words}));await w.ended(window,sent.turnId);ids.push(sent.threadId)}
  await w.restart();const again=await w.open(),before=(await w.requests()).length;
  for(const threadId of ids){
    const {thread,liveTurn}=await again.request("trebell/thread/view",{threadId});assert.deepEqual([thread.status.type,liveTurn],["idle",undefined]);
    assert.deepEqual((await again.request("thread/turns/list",{threadId,limit:20,sortDirection:"desc",itemsView:"full"})).data.map(texts),[[["final","One."]]]);
  }
  const later=(await w.requests()).slice(before);assert.deepEqual([...new Set(later.map(entry=>entry.method))].sort(),["initialize","thread/list","thread/turns/list"]);assert.equal(new Set(later.map(entry=>entry.pid)).size,1,"one process read both");
  // A window without the grant neither reads nor sends.
  const plain=await w.open({hello:{...nextHello(),accepts:["timeline"]}});await assert.rejects(plain.request("trebell/thread/view",{threadId:ids[0]}));
});

test("WIRE-CODEX-01, WIRE-RESUME-01: a turn another window started shows live from where it is, with every step so far, and goes on to the same end",slow,async t=>{
  const w=await world(t,{steps:[{say:"I look first.",phase:"commentary"},{run:"npm test",trusted:true,output:"ok 1\n",hold:"half"},{say:"All good."}]});
  const classic=await w.classic(),{result:{thread}}=await classic.rpc("thread/start",{cwd:w.cwd,model:"gpt-6-astra"});
  await classic.rpc("turn/start",{threadId:thread.id,cwd:w.cwd,input:[{type:"text",text:"Test it"}],approvalPolicy:"on-request",sandboxPolicy:{type:"workspaceWrite"},_trebellPermissionMode:"edits"});
  await until(()=>classic.got.some(frame=>frame.method==="item/commandExecution/outputDelta"),"the command's output");
  const window=await w.open(),{liveTurn}=await window.request("trebell/thread/view",{threadId:thread.id});
  assert.deepEqual(liveTurn.items.map(item=>item.type).slice(0,2),["userMessage","textSegment"]);assert.equal(liveTurn.phase.kind,"working");
  await w.release("half");const turn=await w.ended(window,liveTurn.id);
  assert.deepEqual(turn.items.map(item=>[item.type,item.phase??item.status??null]),[["userMessage",null],["textSegment","commentary"],["commandExecution","completed"],["textSegment","final"]]);
  // The next turn of the classic window reaches the new UI without anyone opening the thread again.
  await classic.rpc("turn/start",{threadId:thread.id,cwd:w.cwd,input:[{type:"text",text:"Once more"}]});
  await window.waitFor(frame=>frame.method==="turn/completed"&&frame.params.turn.id!==turn.id);clean(window,frameIssues);
});

test("WIRE-CODEX-02: an approval waits for a window that can take it, whoever answers first settles it, and Allow session and Auto-accept edits ask no more than they should",slow,async t=>{
  const ask={run:"npm publish",ask:true,output:"done\n"},w=await world(t,{scripts:{Twice:[ask,{...ask,run:"npm pack"},{say:"Both ran."}],Edit:[{edit:"parser.js",ask:true},{say:"Edited."}],Publish:[ask,{say:"Published."}]}}),window=await w.open();
  const sent=await w.send(window,w.draft("m-1",w.project,{text:"Publish it"})),{threadId}=sent;
  const request=await asked(window);assert.deepEqual([request.params.threadId,request.params.turnId,request.params.command,request.params.toolCall.kind,request.params.trebellSessionScope],[threadId,sent.turnId,"npm publish","execute","command"]);
  // The window goes. The approval waits for the next one, under the same id.
  await window.close();const next=await w.open(),again=await asked(next);assert.equal(again.id,request.id);
  assert.equal((await next.request("trebell/threads/list",{})).threads.find(record=>record.id===threadId).pending,"approval");
  // A classic window that shows the thread answers first.
  const classic=await w.classic();await classic.rpc("thread/resume",{threadId,excludeTurns:true});next.reply(again.id,{decision:"accept"});
  assert.deepEqual(texts(await w.ended(next,sent.turnId)),[["final","Published."]]);
  const twice=await w.send(next,w.draft("m-2",{threadId},{text:"Twice"})),first=await asked(next);next.reply(first.id,{decision:"acceptForSession"});
  await w.ended(next,twice.turnId);assert.equal(next.asked.filter(message=>message.params.turnId===twice.turnId).length,1,"the second command ran under the session's yes");
  // The level Codex cannot name itself: edits go through, and the thread keeps it.
  const edit=await w.send(next,w.draft("m-3",{threadId},{text:"Edit it",permissionMode:"edits"}));
  assert.deepEqual((await w.ended(next,edit.turnId)).items.map(item=>item.status).filter(Boolean),["completed"]);assert.equal(next.asked.some(message=>message.params.turnId===edit.turnId),false);
  assert.equal((await next.request("trebell/thread/view",{threadId})).thread.providerMeta.permissionProfile,"edits");
  assert.deepEqual((await w.answers()).map(answer=>answer.result.decision),["accept","acceptForSession","acceptForSession","accept"]);clean(next,frameIssues);
});

test("WIRE-CODEX-02: Supervised asks before every command and edit of Codex's, from the new UI and from the classic, a message that names no level too, and Auto-accept edits before the commands alone",slow,async t=>{
  const steps=[{run:"rg offset",trusted:true,output:"1\n"},{run:"npm test",output:"ok\n"},{edit:"parser.js"},{say:"Done."}],w=await world(t,{steps}),window=await w.open();
  const policies=async()=>(await w.requests("turn/start")).map(entry=>entry.params.approvalPolicy),decide=async decision=>{const request=await asked(window);window.reply(request.id,{decision});return request.params};
  const sent=await w.send(window,w.draft("m-1",w.project)),{threadId}=sent;
  assert.equal((await decide("accept")).command,"npm test");assert.deepEqual((await decide("decline")).trebellFileChanges.map(file=>file.path),["parser.js"]);
  assert.deepEqual((await w.ended(window,sent.turnId)).items.filter(item=>item.status).map(item=>[item.type,item.status]),[["commandExecution","completed"],["commandExecution","completed"],["fileChange","declined"]]);
  const edits=await w.send(window,w.draft("m-2",{threadId},{permissionMode:"edits"}));assert.equal((await decide("accept")).command,"npm test");
  assert.deepEqual((await w.ended(window,edits.turnId)).items.filter(item=>item.status).map(item=>[item.type,item.status]),[["commandExecution","completed"],["commandExecution","completed"],["fileChange","completed"]]);
  assert.deepEqual(await policies(),["untrusted","untrusted"]);assert.equal(window.asked.length,3,"the edit asked nobody");
  // The classic window names its level the same way, and a message with none is Supervised. Auto-accept edits asks it before the command too.
  const classic=await w.classic(),asks=method=>classic.asked.filter(request=>request.method===`item/${method}/requestApproval`);
  for(const [at,level] of [{_trebellPermissionMode:"supervised"},{},{_trebellPermissionMode:"edits"}].entries()){
    const {result:{thread}}=await classic.rpc("thread/start",{cwd:w.cwd,model:"gpt-6-astra"});await classic.rpc("turn/start",{threadId:thread.id,cwd:w.cwd,input:[{type:"text",text:"Test it"}],approvalPolicy:"on-request",sandboxPolicy:{type:"workspaceWrite"},...level});
    await until(()=>asks("commandExecution").length===at+1,"the classic to be asked");assert.equal((await w.requests("turn/start")).at(-1).params.approvalPolicy,"untrusted");
    // Its yes to the command brings the edit: a card of its own, but at Auto-accept edits none.
    classic.reply(asks("commandExecution").at(-1).id,{decision:"accept"});
    if(level._trebellPermissionMode==="edits"){await until(()=>classic.got.some(frame=>frame.method==="turn/completed"&&frame.params.threadId===thread.id),"the turn's end");assert.equal(asks("fileChange").length,at)}
    else await until(()=>asks("fileChange").length===at+1,"the classic to be asked about the edit");
  }
  // Codex gives its questions to a reviewer model of its own for some accounts, so both windows' requests name the person.
  for(const [method,count] of [["thread/start",4],["turn/start",5]])assert.deepEqual((await w.requests(method)).map(({params})=>params.approvalsReviewer),Array(count).fill("user"),method);
  assert.equal(JSON.stringify(await w.requests()).includes("_trebell"),false);
});

test("REQUEST-REFUSE-01: Codex gets a refusal first and then the person's note into the same turn, where it stands as their message, and a refusal with stop ends the turn",slow,async t=>{
  const w=await world(t,{steps:[{run:"npm test",ask:true},{run:"npm run lint",ask:true},{say:"Done."}]}),window=await w.open(),sent=await w.send(window,w.draft("m-1",w.project)),{threadId,turnId}=sent;
  const first=await asked(window);assert.deepEqual(first.params.trebellRefusal,["note","stop"]);window.reply(first.id,{decision:"decline",note:"Use yarn here."});
  const steered=await until(async()=>(await w.requests("turn/steer"))[0],"the note in the turn");
  assert.deepEqual([(await w.answers())[0].result.decision,steered.params.expectedTurnId,steered.params.input.map(part=>part.text)],["decline",turnId,["Use yarn here."]]);
  window.reply((await asked(window)).id,{decision:"decline",stop:true});
  const turn=await w.ended(window,turnId);assert.equal(turn.status,"cancelled");
  assert.ok(turn.items.some(item=>item.type==="userMessage"&&JSON.stringify(item.content).includes("Use yarn here.")));
  assert.equal((await window.request("trebell/thread/view",{threadId})).thread.status.type,"idle");clean(window,frameIssues);
});

test("WIRE-CODEX-02, LEDGER-REQ-22, LEDGER-REQ-58: a step Codex's own reviewer refused is told in the turn and can be allowed after all, until the next turn begins, and holds nothing up meanwhile",slow,async t=>{
  const w=await world(t,{steps:[{refuse:"npm publish",why:"It publishes to a public registry."},{say:"I left it out."}]}),window=await w.open();
  const sent=await w.send(window,w.draft("m-1",w.project)),{threadId}=sent,turn=await w.ended(window,sent.turnId);
  assert.deepEqual(turn.items.filter(item=>item.type==="notice").map(item=>[item.tone,item.title]),[["warning","Codex's reviewer refused: npm publish. It publishes to a public registry."]]);assert.deepEqual(texts(turn),[["final","I left it out."]]);
  const card=await asked(window);assert.deepEqual([card.params.trebellTitle,card.params.reason,card.params.command,card.params.approvalOptions.map(option=>option.decision)],["Let Codex do it anyway?",undefined,"npm publish",["decline","accept"]]);
  window.reply(card.id,{decision:"accept"});await until(async()=>(await w.requests("thread/approveGuardianDeniedAction")).length===1,"Codex to be told");
  const [{params:{event}}]=await w.requests("thread/approveGuardianDeniedAction");assert.deepEqual([event.status,event.risk_level,event.turn_id,event.action],["denied","high",sent.turnId,{type:"command",source:"shell",command:"npm publish",cwd:w.cwd}]);
  // Left alone, it goes once the next turn begins.
  const again=await w.send(window,w.draft("m-2",{threadId}));await w.ended(window,again.turnId);const left=await asked(window);
  const next=await w.send(window,w.draft("m-3",{threadId}));await window.waitFor(frame=>frame.method==="serverRequest/resolved"&&frame.params.requestId===left.id);await w.ended(window,next.turnId);
  assert.equal((await w.requests("thread/approveGuardianDeniedAction")).length,1);clean(window,frameIssues);
});

test("WIRE-CODEX-03, LEDGER-COMP-76, LEDGER-COMP-179: a model, level or speed picked while Codex works reaches the running turn where Codex can change it, which the turn says, and /feedback goes to Codex with the thread and the person's words",slow,async t=>{
  const w=await world(t,{steps:[{wait:"go"},{say:"Done."}]}),window=await w.open(),sent=await w.send(window,w.draft("m-1",w.project)),{threadId}=sent;
  const pick=params=>window.request("thread/settings/update",{threadId,...params});await window.waitFor(frame=>frame.method==="turn/started");
  assert.equal((await pick({model:"gpt-5.6-sol",modelLabel:"GPT-5.6-SOL",effort:"low"})).changed,true);assert.equal((await pick({serviceTier:"priority"})).changed,true);
  assert.deepEqual((await w.requests("turn/settings/update")).map(entry=>entry.params),[{threadId,turnId:sent.turnId,model:"gpt-5.6-sol",effort:"low"},{threadId,turnId:sent.turnId,serviceTier:"priority"}]);
  await w.release("go");const turn=await w.ended(window,sent.turnId);assert.deepEqual([turn.model,turn.modelLabel],["gpt-5.6-sol","GPT-5.6-SOL"]);
  assert.deepEqual(turn.items.filter(item=>item.type==="notice").map(item=>item.title),["From here on Codex works with GPT-5.6-SOL."]);assert.equal((await pick({effort:"high"})).changed,false,"no turn runs");
  assert.deepEqual(await window.request("trebell/thread/feedback",{threadId,reason:"It stopped early"}),{ok:true});
  assert.deepEqual((await w.requests("feedback/upload")).map(entry=>entry.params),[{classification:"bug",reason:"It stopped early",threadId,includeLogs:true}]);
  await w.script({feedbackFails:"Uploads are turned off.",keepsModel:true});clean(window,frameIssues);
});

test("WIRE-CODEX-02, WIRE-FEED-03: while a Codex command waits for a yes its step and its thread say so, and a step the reviewer refused, which holds nothing up, has the thread go on working",slow,async t=>{
  const w=await world(t,{steps:[{run:"npm publish",ask:true,output:"done\n"},{refuse:"rm -rf ../shared"},{wait:"go"},{say:"Done."}]}),window=await w.open(),sent=await w.send(window,w.draft("m-1",w.project)),{threadId}=sent;
  const card=await asked(window),marks=()=>window.frames.filter(frame=>frame.method==="item/tool/progress"&&frame.params.item.type==="commandExecution").map(frame=>frame.params.item.awaitingApproval),listed=async()=>(await window.request("trebell/threads/list",{})).threads[0];
  await until(()=>marks().length===1,"the step to say that it waits");assert.deepEqual(marks(),[true]);assert.deepEqual([(await listed()).run,(await listed()).pending],["working","approval"]);
  window.reply(card.id,{decision:"accept"});const refused=await asked(window);assert.equal(refused.params.trebellOptional,true);assert.deepEqual(marks(),[true,false]);assert.deepEqual([(await listed()).run,(await listed()).pending],["working",null]);
  await w.release("go");const turn=await w.ended(window,sent.turnId);assert.ok(turn.items.every(item=>!item.awaitingApproval));clean(window,frameIssues);
});
test("WIRE-CODEX-02: Codex's questions, an MCP form and a request nobody answers before Stop reach the window's own cards, and Stop takes the open one down",slow,async t=>{
  const w=await world(t,{scripts:{Ask:[{request:"item/tool/requestUserInput",params:{isBlocking:true,questions:[{id:"q",header:"Where",question:"Which folder?",options:[{label:"src",description:""}]}]},then:"Got "},{request:"mcpServer/elicitation/request",params:{serverName:"docs",mode:"form",message:"Your name?",requestedSchema:{type:"object",properties:{name:{type:"string"}}},_meta:null},then:"Form "}],Hold:[{run:"rm -r out",ask:true}]}}),window=await w.open();
  const sent=await w.send(window,w.draft("m-1",w.project,{text:"Ask me"})),{threadId}=sent;
  window.reply((await asked(window,"item/tool/requestUserInput")).id,{answers:{q:{answers:["src"]}}});window.reply((await asked(window,"mcpServer/elicitation/request")).id,{action:"accept",content:{name:"Ada"}});
  assert.deepEqual(texts(await w.ended(window,sent.turnId)).map(([,words])=>words),['Got {"answers":{"q":{"answers":["src"]}}}','Form {"action":"accept","content":{"name":"Ada"},"_meta":null}']);
  const held=await w.send(window,w.draft("m-2",{threadId},{text:"Hold it"})),card=await asked(window);
  assert.deepEqual(await window.request("turn/interrupt",{threadId,turnId:held.turnId}),{ok:true});
  await window.waitFor(frame=>frame.method==="serverRequest/resolved"&&frame.params.requestId===card.id);assert.equal((await w.ended(window,held.turnId)).status,"cancelled");clean(window,frameIssues);
});

test("WIRE-SUBMIT-03, WIRE-PHASE-02: Stop ends a Codex turn before Codex began it, while it runs, and by force when Codex does not answer it",slow,async t=>{
  const w=await world(t,{steps:[{say:"Working on it",hold:"never"}],queued:400}),window=await w.open();
  const {submissionId}=await window.request(SUBMIT,w.draft("m-0",w.project));
  assert.equal((await window.request("trebell/submission/cancel",{submissionId})).cancelled,true);
  const sent=await w.send(window,w.draft("m-1",w.project)),{threadId}=sent;assert.equal((await window.request("trebell/thread/view",{threadId})).liveTurn,undefined,"Codex has not begun it");
  assert.deepEqual(await window.request("turn/interrupt",{threadId,turnId:sent.turnId}),{ok:true});assert.equal((await w.ended(window,sent.turnId)).status,"cancelled");
  const next=await w.send(window,w.draft("m-2",{threadId}));await window.waitFor(frame=>frame.method==="item/agentMessage/delta"&&frame.params.turnId===next.turnId);
  assert.deepEqual(await window.request("turn/interrupt",{threadId,turnId:next.turnId}),{ok:true});
  const stopped=await w.ended(window,next.turnId);assert.deepEqual([stopped.status,texts(stopped).length],["cancelled",1],"what was written stays");
});
test("WIRE-CONTINUE-01 c: a Codex turn the person stopped goes on in a turn of Codex's own, with no message, the thread's own model and level, and the words that say so; one that completed does not",slow,async t=>{
  const w=await world(t,{scripts:{Long:[{say:"First part",phase:"commentary"},{wait:"never"}]},steps:[{say:"And the rest."}]}),window=await w.open(),sent=await w.send(window,w.draft("m-1",w.project,{text:"Long work",model:"gpt-5.6-sol",permissionMode:"edits"})),{threadId,turnId}=sent;
  const go=id=>window.request("trebell/turn/continue",{threadId,turnId:id});await window.waitFor(frame=>frame.method==="item/agentMessage/delta");await assert.rejects(go(turnId),/stopped or failed/);
  await window.request("turn/interrupt",{threadId,turnId});await w.ended(window,turnId);await assert.rejects(go("another"),/last turn/);
  const {turn}=await go(turnId),next=await w.ended(window,turn.id);assert.notEqual(turn.id,turnId);
  assert.deepEqual([next.status,next.items.map(item=>item.type),next.model,next.permissionProfile],["completed",["textSegment"],"gpt-5.6-sol","edits"]);
  const {params}=(await w.requests("turn/start")).at(-1);assert.deepEqual(params.input,[]);assert.match(params.additionalContext["trebell.carry_on"].value,/go on from there/);
  await assert.rejects(go(turn.id),/stopped or failed/);assert.equal((await w.requests("turn/start")).length,2);clean(window,frameIssues);
});
test("WIRE-PHASE-02: a Stop Codex leaves unanswered says so, and Force stop ends the turn here and lets the next message run",slow,async t=>{
  const w=await world(t,{scripts:{Hang:[{say:"Hanging",hold:"never"}]},steps:[{say:"Back."}],ignoresStop:true},{options:{stopConfirmMs:300}}),window=await w.open(),sent=await w.send(window,w.draft("m-1",w.project,{text:"Hang on"})),{threadId,turnId}=sent;
  await window.waitFor(frame=>frame.method==="item/agentMessage/delta");
  assert.deepEqual(await window.request("turn/interrupt",{threadId,turnId}),{ok:true,unanswered:true});
  assert.deepEqual(window.frames.filter(frame=>frame.method==="trebell/turn/phase").map(frame=>frame.params.phase.kind),["working","stopping","stop-unanswered"]);
  assert.deepEqual(await window.request("turn/forceStop",{threadId,turnId}),{ok:true,ended:true});assert.equal((await w.ended(window,turnId)).status,"cancelled");
  const next=await w.send(window,w.draft("m-2",{threadId}));assert.equal(next.state,"done",JSON.stringify(next));assert.deepEqual(texts(await w.ended(window,next.turnId)),[["final","Back."]]);
});

test("CONV-MSG-01 g, COMPOSER-FOLLOW-01: a message sent into a Codex turn shows at once and waits until Codex reads it, and one it never read says so when the turn is stopped, live and read back",slow,async t=>{
  const w=await world(t,{slowSteer:true,steps:[{run:"npm test",ask:false,output:"ok\n",hold:"tests"},{wait:"model"},{say:"Both are done."}]}),window=await w.open(),{threadId,turnId}=await w.send(window,w.draft("m-1",w.project));
  const steers=turn=>turn.items.filter(item=>item.id.startsWith("steer-")).map(item=>[item.id,item.content[0].text,item.waits===true,item.notSent??null]),said=()=>window.frames.filter(frame=>frame.method==="item/completed"&&frame.params.item.type==="userMessage"&&frame.params.item.id!=null&&String(frame.params.item.id).startsWith("steer-")).map(frame=>frame.params.item.waits===true);
  const read=async()=>(await window.request("thread/turns/list",{threadId,limit:1,sortDirection:"desc",itemsView:"full"})).data[0],live=async()=>(await window.request("trebell/thread/view",{threadId})).liveTurn;
  await window.waitFor(frame=>frame.method==="item/commandExecution/outputDelta");await w.send(window,w.draft("m-2",{threadId},{text:"And the docs",followUp:"steer"}));
  assert.deepEqual([said(),steers(await live())],[[true],[["steer-m-2","And the docs",true,null]]]);
  // Codex reads it once the command is over. It is the same message, and it reads the same from Codex's own copy.
  await w.release("tests");await window.waitFor(frame=>frame.method==="item/completed"&&frame.params.item.id==="steer-m-2"&&!frame.params.item.waits);assert.deepEqual([said(),steers(await live())],[[true,false],[["steer-m-2","And the docs",false,null]]]);
  await w.send(window,w.draft("m-3",{threadId},{text:"Not the tests",followUp:"steer"}));await window.request("turn/interrupt",{threadId,turnId});
  const note="Not sent: Codex had not read this message when the turn was stopped.",wanted=[["steer-m-2","And the docs",false,null],["steer-m-3","Not the tests",false,note]],ended=await w.ended(window,turnId);
  assert.deepEqual(window.frames.filter(frame=>frame.method==="item/notSent").map(({params})=>[params.itemId,params.notSent]),[["steer-m-3",note]]);assert.deepEqual([steers(ended),steers(await read())],[wanted,wanted]);
  await w.restart();const again=await w.open(),{data}=await again.request("thread/turns/list",{threadId,limit:1,sortDirection:"desc",itemsView:"full"});assert.deepEqual(steers(data[0]),wanted);clean(window,frameIssues);clean(again,frameIssues);
});

test("COMPOSER-FOLLOW-01, COMPOSER-QUEUE-01: a message queued behind a Codex turn starts by itself with the level it was queued with, one steered goes into the turn, and Send now takes one from the queue",slow,async t=>{
  const w=await world(t,{scripts:{Long:[{say:"First part",phase:"commentary",hold:"go"},{say:"Done."}]},steps:[{say:"Next."}]}),window=await w.open(),sent=await w.send(window,w.draft("m-1",w.project,{text:"Long work"})),{threadId,turnId}=sent;
  await window.waitFor(frame=>frame.method==="item/agentMessage/delta");
  const busy=await w.send(window,w.draft("m-x",{threadId}));assert.deepEqual([busy.reason,busy.error.code],["refused","turn-running"]);
  assert.equal((await w.send(window,w.draft("m-2",{threadId},{text:"After it",followUp:"queue",permissionMode:"read-only"}))).step,"queue");
  assert.equal((await w.send(window,w.draft("m-3",{threadId},{text:"Mind the tests",followUp:"steer"}))).step,"steer");
  await w.send(window,w.draft("m-4",{threadId},{text:"And the docs",followUp:"queue"}));
  const {data}=await window.request("thread/queue/list",{threadId}),row=data.find(entry=>entry.input[0].text==="And the docs");
  assert.deepEqual(await window.request("thread/queue/delete",{threadId,queuedSubmissionId:row.id,forSteer:true}),{deleted:true});await window.request("turn/steer",{threadId,expectedTurnId:turnId,fromQueuedSubmissionId:row.id});
  await w.release("go");const first=await w.ended(window,turnId);
  assert.deepEqual(first.items.filter(item=>item.type==="userMessage").map(item=>[item.content[0].text,item.clientId]),[["Long work","m-1"],["Mind the tests","m-3"],["And the docs","m-4"]]);
  const {params:{turn}}=await window.waitFor(frame=>frame.method==="turn/completed"&&frame.params.turn.id!==turnId);
  assert.deepEqual([turn.permissionProfile,turn.items[0].content[0].text,turn.items[0].clientId],["read-only","After it","m-2"]);
  assert.deepEqual((await window.request("thread/queue/list",{threadId})).data,[]);assert.equal((await w.requests("turn/start")).at(-1).params.sandboxPolicy.type,"readOnly");
});

test("WIRE-SUBMIT-01: a message to a Codex thread that names no model goes to the thread's own, queued behind its turn or sent after it, and a new thread's is refused",slow,async t=>{
  const w=await world(t,{scripts:{Long:[{say:"First part",phase:"commentary",hold:"go"},{say:"Done."}]},steps:[{say:"Next."}]}),window=await w.open();
  assert.equal((await w.send(window,w.draft("m-0",w.project,{model:null}))).error.code,"model-not-offered");
  const {threadId,turnId}=await w.send(window,w.draft("m-1",w.project,{text:"Long work",model:"gpt-5.6-sol",thinking:"high"}));
  await window.waitFor(frame=>frame.method==="item/agentMessage/delta");
  assert.equal((await w.send(window,w.draft("m-2",{threadId},{text:"After it",followUp:"queue",model:null}))).step,"queue");
  await w.release("go");await w.ended(window,turnId);await window.waitFor(frame=>frame.method==="turn/completed"&&frame.params.turn.id!==turnId);
  const last=await w.send(window,w.draft("m-3",{threadId},{model:null}));await w.ended(window,last.turnId);
  assert.deepEqual((await w.requests("turn/start")).map(({params})=>[params.model,params.effort]),Array(3).fill(["gpt-5.6-sol","high"]));
});

test("COMPOSER-HARNESS-01, LEDGER-COMP-68, LEDGER-COMP-129: thinking, speed and Plan go to Codex as its own settings, and a thread goes on with them until the person picks others",slow,async t=>{
  const w=await world(t,{}),window=await w.open(),sent=await w.send(window,w.draft("m-1",w.project,{thinking:"high",speed:"priority",collaborationMode:"plan"})),{threadId}=sent;await w.ended(window,sent.turnId);
  const settings=async()=>{const {thread}=await window.request("trebell/thread/view",{threadId});return [thread.model,thread.settings.effort,thread.settings.serviceTier,thread.settings.collaborationMode.mode]};
  await until(async()=>(await settings())[1]==="high","the thread's own settings");assert.deepEqual(await settings(),["gpt-6-astra","high","priority","plan"]);
  const next=await w.send(window,w.draft("m-2",{threadId}));await w.ended(window,next.turnId);
  const other=await w.send(window,w.draft("m-3",{threadId},{model:"gpt-5.6-sol"}));await w.ended(window,other.turnId);
  const turns=(await w.requests("turn/start")).map(({params})=>[params.model,params.effort,params.serviceTier??null,params.collaborationMode.mode,params.collaborationMode.settings.reasoning_effort]);
  assert.deepEqual(turns,[["gpt-6-astra","high","priority","plan","high"],["gpt-6-astra","high",null,"default","high"],["gpt-5.6-sol","low",null,"default","low"]]);
  const refused=await w.send(window,w.draft("m-4",{threadId},{model:"gpt-1"}));assert.equal(refused.error.code,"model-not-offered");
});

test("LEDGER-COMP-130, LEDGER-CONV-64: files go to Codex by the lines it opens them from, an image as itself too, and show under the message without those lines",slow,async t=>{
  const w=await world(t,{}),window=await w.open(),notes=join(w.cwd,"notes.txt"),shot=join(w.cwd,"shot.png");
  const {writeFile}=await import("node:fs/promises");await writeFile(notes,"remember");await writeFile(shot,"png");
  const file=path=>({path,name:path.split(/[\\/]/).pop(),mime:"",size:4}),sent=await w.send(window,w.draft("m-1",w.project,{attachments:[file(notes),file(shot)]})),turn=await w.ended(window,sent.turnId);
  const [{params}]=await w.requests("turn/start");assert.equal(params.input[0].text,`Check parser.js\n\n[File attachment "notes.txt" at ${notes}]\n[Image attachment "shot.png" at ${shot}]`);assert.deepEqual(params.input[1],{type:"localImage",path:shot});
  assert.deepEqual(turn.items[0].content,[{type:"text",text:"Check parser.js"},{type:"mention",path:notes,name:"notes.txt"},{type:"localImage",path:shot,name:"shot.png"}]);
});

test("WIRE-SUBMIT-01: a Codex message sent again after Trebell restarted is told the turn that took it, and goes to Codex once",slow,async t=>{
  const w=await world(t,{}),window=await w.open(),first=await w.send(window,w.draft("m-0",w.project)),{threadId}=first;await w.ended(window,first.turnId);
  const params=w.draft("m-1",{threadId},{text:"Only once"}),sent=await w.send(window,params);await w.ended(window,sent.turnId);
  await w.restart();const again=await w.open(),answer=await w.send(again,params);
  assert.deepEqual([answer.state,answer.turnId],["done",sent.turnId]);assert.equal((await w.requests("turn/start")).filter(entry=>entry.params.clientUserMessageId==="m-1").length,1);
});

test("LEDGER-REC-5: a Codex that dies during a turn ends the turn with what it said, and the next message goes on in a new one",slow,async t=>{
  const w=await world(t,{scripts:{Crash:[{say:"Half",phase:"commentary"},{die:true}]},steps:[{say:"Here again."}]}),window=await w.open(),sent=await w.send(window,w.draft("m-1",w.project,{text:"Crash now"})),{threadId}=sent;
  const turn=await w.ended(window,sent.turnId);assert.equal(turn.status,"failed");assert.match(turn.error.message,/Codex/);assert.deepEqual(texts(turn),[["commentary","Half"]]);
  const next=await w.send(window,w.draft("m-2",{threadId}));assert.equal(next.state,"done",JSON.stringify(next));assert.deepEqual(texts(await w.ended(window,next.turnId)),[["final","Here again."]]);clean(window,frameIssues);
});

test("WIRE-CODEX-03: an app-server goes on while any window follows its thread, whatever another does, and one left idle by all stops",slow,async t=>{
  const w=await world(t,{scripts:{Long:[{say:"Working",hold:"go"}]},steps:[{say:"Quick."}]}),window=await w.open(),sent=await w.send(window,w.draft("m-1",w.project,{text:"Long work"})),{threadId}=sent;
  await window.waitFor(frame=>frame.method==="item/agentMessage/delta");
  // A classic window shows the thread, leaves it, and picks Codex for itself: the turn goes on.
  const classic=await w.classic();await classic.rpc("thread/resume",{threadId,excludeTurns:true});await classic.rpc("thread/unsubscribe",{threadId});
  await w.api("/api/agent-runtimes",{action:"select",runtime:"codex"});
  await w.release("go");assert.equal((await w.ended(window,sent.turnId)).status,"completed");
  const next=await w.send(window,w.draft("m-2",{threadId}));await w.ended(window,next.turnId);
  const [a,b]=(await w.requests("turn/start")).map(entry=>entry.pid);assert.equal(a,b,"the same app-server served both turns");
});
test("WIRE-CODEX-03: a Codex thread left idle lets its app-server go, and the next message starts one again",slow,async t=>{
  process.env.TREBELL_AGENT_SESSION_IDLE_MS="150";process.env.TREBELL_AGENT_SESSION_SWEEP_MS="50";
  try{
    const w=await world(t,{}),window=await w.open(),sent=await w.send(window,w.draft("m-1",w.project)),{threadId}=sent;await w.ended(window,sent.turnId);
    const [{pid}]=await w.requests("turn/start"),alive=()=>{try{process.kill(pid,0);return true}catch{return false}};
    await until(()=>!alive(),"the idle app-server to stop");const next=await w.send(window,w.draft("m-2",{threadId}));await w.ended(window,next.turnId);
    assert.notEqual((await w.requests("turn/start")).at(-1).pid,pid);
  }finally{delete process.env.TREBELL_AGENT_SESSION_IDLE_MS;delete process.env.TREBELL_AGENT_SESSION_SWEEP_MS}
});

test("WIRE-CODEX-03, SIDEBAR-MOVE-01, SIDEBAR-ARCHIVE-01: a Codex thread is pinned in Codex's own section, archived, brought back and deleted, and none of it starts an app-server for a thread that rests",slow,async t=>{
  const w=await world(t);let window=await w.open();
  const sent=await w.send(window,w.draft("m-1",w.project)),{threadId}=sent;await w.ended(window,sent.turnId);await w.restart();window=await w.open();
  const listed=async()=>(await window.request("trebell/threads/list",{})).threads.find(record=>record.id===threadId);
  const moved=await window.request("thread/section/move",{threadId,sectionId:"Pinned",beforeThreadId:null});assert.equal(moved.thread.section.name,"Pinned");assert.deepEqual((await listed()).section,{kind:"pinned",name:null});
  await window.request("thread/section/move",{threadId,sectionId:"Settled",beforeThreadId:null});await window.request("thread/section/move",{threadId,sectionId:"Pinned",beforeThreadId:null});
  assert.deepEqual((await w.requests("threadSection/create")).map(entry=>entry.params.name),["Pinned","Settled"],"a section Codex has is used again");
  await window.request("thread/section/move",{threadId,sectionId:null,beforeThreadId:null});assert.equal((await listed()).section.kind,"active");
  await window.request("thread/archive",{threadId});assert.equal(await listed(),undefined);
  assert.equal((await window.request("thread/unarchive",{threadId})).thread.archived,false);assert.equal((await listed()).archived,false);
  assert.equal((await w.requests("thread/resume")).length,0);
  await window.request("thread/delete",{threadId});assert.equal(await listed(),undefined);
  await assert.rejects(window.request("trebell/thread/view",{threadId}),/not available/);
  clean(window,frameIssues);
});

test("WIRE-CODEX-03: archiving a Codex thread at work stops its turn first, deleting one takes its queue along, and Codex's answer may come after it let the thread go",slow,async t=>{
  const w=await world(t,{steps:[{say:"On my way",phase:"commentary"},{wait:"never"}]}),window=await w.open();
  const sent=await w.send(window,w.draft("m-1",w.project)),{threadId}=sent;await window.waitFor(frame=>frame.method==="item/completed"&&frame.params.item.text==="On my way");
  await window.request("thread/archive",{threadId});const ended=await w.ended(window,sent.turnId);assert.equal(ended.status,"cancelled");
  assert.equal((await window.request("trebell/threads/list",{})).threads.length,0);
  const other=await w.send(window,w.draft("m-2",w.project));await w.send(window,w.draft("m-3",{threadId:other.threadId},{followUp:"queue"}));
  await window.request("thread/delete",{threadId:other.threadId});assert.equal((await w.ended(window,other.turnId)).status,"cancelled");
  assert.equal((await window.request("trebell/threads/list",{})).threads.length,0);await new Promise(resolve=>setTimeout(resolve,300));
  assert.equal((await w.requests("turn/start")).length,2,"what waited in its queue went with it");
});

test("SIDEBAR-FORK-01: a fork of a Codex thread holds its conversation, goes on by itself with the source's settings, and is refused while a turn runs",slow,async t=>{
  const w=await world(t,{scripts:{"Hold on":[{wait:"go"}]}}),window=await w.open(),sent=await w.send(window,w.draft("m-1",w.project,{thinking:"high",permissionMode:"edits"})),{threadId}=sent;await w.ended(window,sent.turnId);
  const {thread}=await window.request("thread/fork",{threadId});assert.notEqual(thread.id,threadId);
  assert.deepEqual([thread.runtime,thread.cwd,thread.model,thread.settings.effort,thread.providerMeta.permissionProfile],["codex",w.cwd,"gpt-6-astra","high","edits"]);
  assert.deepEqual((await window.request("thread/turns/list",{threadId:thread.id,limit:5,sortDirection:"desc"})).data.map(texts),[[["final","Checked."]]]);
  assert.equal((await window.request("trebell/threads/list",{})).threads.length,2);assert.equal((await w.requests("thread/unsubscribe")).at(-1).params.threadId,thread.id,"the process that read it holds it no longer");
  const next=await w.send(window,w.draft("m-2",{threadId:thread.id}));await w.ended(window,next.turnId);
  assert.equal((await window.request("thread/turns/list",{threadId:thread.id,limit:5,sortDirection:"desc"})).data.length,2);assert.equal((await window.request("thread/turns/list",{threadId,limit:5,sortDirection:"desc"})).data.length,1);
  const held=await w.send(window,w.draft("m-3",{threadId},{text:"Hold on"}));await assert.rejects(window.request("thread/fork",{threadId}),/Stop the running Codex turn/);await w.release("go");await w.ended(window,held.turnId);
});

test("LEDGER-PROJ-22, LEDGER-PROJ-50: a Codex thread is filed under Codex's project of its folder, made once, an older one as its next message goes, a General chat under none",slow,async t=>{
  const w=await world(t),window=await w.open(),first=await w.send(window,w.draft("m-1",w.project)),second=await w.send(window,w.draft("m-2",w.project));for(const sent of [first,second])await w.ended(window,sent.turnId);
  const made=await w.requests("project/create");assert.equal(made.length,1);assert.deepEqual([made[0].params.name,made[0].params.roots,made[0].params.metadata.trebellManaged],["parser",[{path:w.cwd}],"true"]);
  const starts=await w.requests("thread/start");assert.equal(starts.length,2);assert.ok(starts[0].params.projectId);assert.equal(starts[0].params.projectId,starts[1].params.projectId);
  const general=await w.send(window,w.draft("m-3",{general:true}));assert.equal(general.state,"done",JSON.stringify(general));await w.ended(window,general.turnId);assert.equal((await w.requests("thread/start")).at(-1).params.projectId,undefined);
  clean(window,frameIssues);
});

test("LEDGER-PROJ-22: a Codex that cannot give a project holds no message up, and the thread says so once",slow,async t=>{
  const w=await world(t,{projectsFail:"The project database is locked."}),window=await w.open(),sent=await w.send(window,w.draft("m-1",w.project));assert.equal(sent.state,"done",JSON.stringify(sent));
  const turn=await w.ended(window,sent.turnId);assert.deepEqual(turn.items.filter(item=>item.type==="notice").map(item=>[item.tone,item.title]),[["warning","Codex could not list this thread under its project: The project database is locked."]]);
  const next=await w.send(window,w.draft("m-2",{threadId:sent.threadId}));assert.equal((await w.ended(window,next.turnId)).items.some(item=>item.type==="notice"),false);
});

test("WIRE-CODEX-03, LEDGER-THREAD-39: threads made in Codex's other apps show in the list once the person opens a Codex thread, each with its title, and a renamed one takes its new name",slow,async t=>{
  const w=await world(t);let window=await w.open();const sent=await w.send(window,w.draft("m-1",w.project)),{threadId}=sent;
  assert.equal((await window.request("trebell/threads/list",{})).threads[0].title,"Check parser.js","its first message, while its first turn runs");await w.ended(window,sent.turnId);await w.restart();
  const file=(await readdir(join(w.root,"threads"))).find(name=>name.startsWith(threadId)),stored=JSON.parse(await readFile(join(w.root,"threads",file),"utf8"));
  await writeFile(join(w.root,"threads","elsewhere.json"),JSON.stringify({...stored,id:"elsewhere",name:"From the terminal",turns:[]}));await writeFile(join(w.root,"threads",file),JSON.stringify({...stored,name:"Parser offsets"}));
  window=await w.open();assert.deepEqual((await window.request("trebell/threads/list",{})).threads.map(record=>record.title),["Check parser.js"],"the list alone starts no Codex");assert.equal((await w.requests("thread/list")).length,0);
  await window.request("trebell/thread/view",{threadId});
  await until(async()=>(await window.request("trebell/threads/list",{})).threads.length===2,"the thread from the terminal");
  assert.deepEqual((await window.request("trebell/threads/list",{})).threads.map(record=>record.title).sort(),["From the terminal","Parser offsets"]);
  assert.equal((await window.request("trebell/thread/view",{threadId:"elsewhere"})).thread.cwd,w.cwd);
});

test("LEDGER-COMP-137, WIRE-CODEX-01: Compact runs as a turn of Codex's own that shows its compaction, and an older Codex without pages still gives its history",slow,async t=>{
  const w=await world(t,{noPages:true}),window=await w.open(),sent=await w.send(window,w.draft("m-1",w.project)),{threadId}=sent;await w.ended(window,sent.turnId);
  const {turn}=await window.request("thread/compact/start",{threadId});const ended=await w.ended(window,turn.id);assert.deepEqual(ended.items.map(item=>[item.type,item.status]),[["contextCompaction","completed"]]);
  const first=await window.request("thread/turns/list",{threadId,limit:1,sortDirection:"desc"}),second=await window.request("thread/turns/list",{threadId,limit:1,sortDirection:"desc",cursor:first.nextCursor});
  assert.deepEqual([first.data[0].id,texts(second.data[0]),second.nextCursor],[turn.id,[["final","Checked."]],null]);
  const {thread}=await window.request("thread/name/set",{threadId,name:"Parser work"});assert.equal(thread.name,"Parser work");
  assert.equal((await window.request("trebell/threads/list",{})).threads.find(record=>record.id===threadId).title,"Parser work");assert.equal(existsSync(join(w.root,"requests.log")),true);
});
