// What Codex asks the person, the whole way through the real server and a stand-in Codex: a question that holds its turn, which its thread
// keeps with the answer (docs/ui-spec/05-requests.md REQUEST-KEPT-01), and one that Codex goes on working beside (REQUEST-OPEN-01).
import test from "node:test";
import assert from "node:assert/strict";
import { clean, codexWorld, until } from "./fixtures/codex-world.mjs";
import { frameIssues } from "../src/ui-protocol/index.mjs";

const world=(t,...given)=>codexWorld(end=>t.after(end),...given),slow={timeout:90_000},QUESTION="item/tool/requestUserInput";
const asked=window=>until(()=>window.asked.find(request=>request.method===QUESTION&&!request.seen),"the window to be asked").then(request=>{request.seen=true;return request});
const options=labels=>labels.map(label=>({label,description:""})),newest=async(window,threadId)=>(await window.request("thread/turns/list",{threadId,limit:5,itemsView:"full"})).data[0];
const kinds=turn=>turn.items.map(item=>item.type),keeps=turn=>turn.items.filter(item=>item.type==="question"),states=turn=>keeps(turn).map(item=>[item.id,item.state,item.questions.map(question=>[question.question,question.picked,question.said])]);
const holds={request:QUESTION,params:{isBlocking:true,questions:[{id:"q",header:"Where",question:"Which folder?",options:options(["src","lib"])},{id:"k",header:"Key",question:"The key?",isSecret:true,options:null}]}};

test("REQUEST-KEPT-01, WIRE-CODEX-01: what Codex asks stays where it was asked in its turn with the answer, live, on a later read and after Trebell started again, and a secret answer only goes to Codex",slow,async t=>{
  const w=await world(t,{steps:[{run:"ls",trusted:true,output:"src\n"},holds,{run:"npm test",trusted:true},{say:"Done."}]}),window=await w.open(),{threadId,turnId}=await w.send(window,w.draft("m-1",w.project));
  const card=await asked(window),live=()=>window.frames.filter(frame=>frame.params?.item?.type==="question").map(frame=>[frame.method,frame.params.item.state]);
  assert.deepEqual([card.params.turnId,card.params.trebellOptional],[turnId,undefined]);assert.deepEqual(live(),[["item/started","waiting"]]);
  window.reply(card.id,{answers:{q:{answers:["lib","But not for long"]},k:{answers:["sk-private"]}}});const turn=await w.ended(window,turnId);
  assert.deepEqual(kinds(turn),["userMessage","commandExecution","question","commandExecution","textSegment"]);assert.deepEqual(live().at(-1),["item/completed","answered"]);
  assert.deepEqual(keeps(turn),[{type:"question",id:card.params.itemId,state:"answered",questions:[{header:"Where",question:"Which folder?",answered:true,picked:["lib"],others:["src"],said:"But not for long",files:[]},{header:"Key",question:"The key?",answered:true,picked:[],others:[],said:"",files:[],secret:true}]}]);
  assert.deepEqual((await w.answers()).map(entry=>entry.result),[{answers:{q:{answers:["lib","But not for long"]},k:{answers:["sk-private"]}}}]);
  assert.deepEqual((await newest(window,threadId)).items,turn.items);await w.restart();const again=await w.open(),read=await newest(again,threadId);assert.deepEqual(read.items,turn.items);
  assert.doesNotMatch(JSON.stringify([window.frames,read]),/sk-private/);clean(window,frameIssues);
});

test("REQUEST-KEPT-01: a question of Codex's whose turn is stopped, or whose Trebell stops, reads unanswered",slow,async t=>{
  const w=await world(t,{steps:[holds,{say:"Done."}]}),window=await w.open(),{threadId,turnId}=await w.send(window,w.draft("m-1",w.project)),card=await asked(window);
  await window.request("turn/interrupt",{threadId,turnId});const turn=await w.ended(window,turnId),gone=[[card.params.itemId,"unanswered",[["Which folder?",[],""],["The key?",[],""]]]];assert.deepEqual([turn.status,states(turn)],["cancelled",gone]);
  const next=await w.send(window,w.draft("m-2",{threadId})),left=await asked(window);assert.equal(left.params.turnId,next.turnId);await w.restart();
  assert.deepEqual(states(await newest(await w.open(),threadId)),[[left.params.itemId,"unanswered",gone[0][2]]]);clean(window,frameIssues);
});

test("REQUEST-OPEN-01: a question in a message Codex sends on its way holds nothing up, and its answer goes into the turn that runs, or as the next message once that turn ended",slow,async t=>{
  const ask=title=>({say:"",phase:"commentary",questions:[{title,options:["src","lib"]},{title:"Anything else?",options:null}]}),w=await world(t,{scripts:{First:[ask("Which folder?"),{wait:"go"},{say:"Done."}],Second:[ask("Which name?"),{say:"Went on."}]},steps:[{say:"Noted."}]});
  const window=await w.open(),first=await w.send(window,w.draft("m-1",w.project,{text:"First"})),{threadId}=first,card=await asked(window),row=async()=>(await window.request("trebell/threads/list",{})).threads.find(thread=>thread.id===threadId);
  assert.deepEqual([card.params.trebellOptional,card.params.turnId,card.params.questions.map(({question,options})=>[question,options.map(option=>option.label)])],[true,first.turnId,[["Which folder?",["src","lib"]],["Anything else?",[]]]]);
  assert.deepEqual([(await row()).run,(await row()).pending],["working",null],"the thread goes on working and waits on nobody");
  window.reply(card.id,{answers:{q1:{answers:["lib"]},q2:{answers:[]}}});const steer=await until(async()=>(await w.requests("turn/steer"))[0],"the answer in the turn");
  assert.deepEqual([steer.params.expectedTurnId,steer.params.input.map(part=>part.text)],[first.turnId,["Which folder?\nlib"]]);await w.release("go");const turn=await w.ended(window,first.turnId);
  assert.deepEqual(states(turn),[[card.params.itemId,"answered",[["Which folder?",["lib"],""],["Anything else?",[],""]]]]);
  // The next one is answered once its turn is over.
  const second=await w.send(window,w.draft("m-2",{threadId},{text:"Second"})),late=await asked(window);await w.ended(window,second.turnId);assert.deepEqual([(await row()).run,(await row()).pending],["idle",null]);
  assert.equal(states(await newest(window,threadId))[0][1],"waiting","its card still waits");window.reply(late.id,{answers:{q1:{answers:["src"]},q2:{answers:["Keep it short"]}}});
  const started=await until(async()=>(await w.requests("turn/start")).find(entry=>entry.params.input.some(part=>part.text?.includes("Which name?"))),"the answer as the next message");
  assert.deepEqual(started.params.input.map(part=>part.text),["Which name?\nsrc\n\nAnything else?\nKeep it short"]);
  const turns=async()=>(await window.request("thread/turns/list",{threadId,limit:5,itemsView:"full"})).data;await until(async()=>(await turns()).length===3&&(await turns())[0].status==="completed","its turn to end");
  assert.deepEqual(states((await turns())[1]),[[late.params.itemId,"answered",[["Which name?",["src"],""],["Anything else?",[],"Keep it short"]]]]);clean(window,frameIssues);
});

test("REQUEST-OPEN-01: a request that Codex says does not hold its turn is answered on that request while Codex waits for it there, and as a message once it no longer does, while a cancel says nothing",slow,async t=>{
  const open=question=>({request:QUESTION,params:{isBlocking:false,questions:[{id:"q",header:"",question,options:options(["src","lib"])}]}}),w=await world(t,{scripts:{First:[open("Which folder?"),{wait:"go"},{say:"Done."}],Second:[open("Which name?"),{say:"Went on."}],Third:[open("Which test?"),{say:"Went on."}]},steps:[{say:"Noted."}]});
  const window=await w.open(),first=await w.send(window,w.draft("m-1",w.project,{text:"First"})),{threadId}=first,card=await asked(window);assert.equal(card.params.trebellOptional,true);
  window.reply(card.id,{answers:{q:{answers:["lib"]}}});await until(async()=>(await w.answers()).length===1,"the answer on the request");assert.deepEqual((await w.answers())[0].result,{answers:{q:{answers:["lib"]}}});await w.release("go");await w.ended(window,first.turnId);
  const second=await w.send(window,w.draft("m-2",{threadId},{text:"Second"})),late=await asked(window);await w.ended(window,second.turnId);window.reply(late.id,{answers:{q:{answers:["src"]}}});
  await until(async()=>(await w.requests("turn/start")).some(entry=>entry.params.input.some(part=>part.text==="Which name?\nsrc")),"the answer as the next message");assert.equal((await w.answers()).length,1);assert.equal((await w.requests("turn/steer")).length,0);
  await until(async()=>(await newest(window,threadId)).status==="completed","that turn to end");const before=(await w.requests("turn/start")).length,third=await w.send(window,w.draft("m-3",{threadId},{text:"Third"})),left=await asked(window);await w.ended(window,third.turnId);
  window.reply(left.id,{answers:{}});await until(async()=>states(await newest(window,threadId))[0]?.[1]==="unanswered","the cancelled question to say so");assert.equal((await w.requests("turn/start")).length,before+1);clean(window,frameIssues);
});
