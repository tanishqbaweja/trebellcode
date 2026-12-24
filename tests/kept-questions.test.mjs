// What an agent asks the person and what they answer stays in the turn (docs/ui-spec/05-requests.md REQUEST-KEPT-01), for every harness
// behind the relay: read live, from the thread as a window opens it again, and as the classic keeps it.
import test from "node:test";
import assert from "node:assert/strict";
import { frameIssues } from "../src/ui-protocol/index.mjs";
import { until } from "./fixtures/codex-world.mjs";
import { harnessWorld } from "./fixtures/harness-world.mjs";
import { nextHello } from "./fixtures/next-window.mjs";
import { claudeResult } from "./fixtures/scripted-claude-sdk.mjs";

const QUESTION="item/tool/requestUserInput",slow={timeout:60_000};
const answers=kind=>({...nextHello([QUESTION]),harnessSends:[kind]}),asked=window=>until(()=>window.asked.find(request=>request.method===QUESTION),"the window to be asked");
const RUNNER={header:"Runner",question:"Which runner should the test use?",options:[{label:"node --test",description:"Built in"},{label:"vitest",description:"Faster",preview:"describe(\"parser\", () => {})"}]};

// Each harness asks in its own words. told: what it got back; answer: what the person answers in the window.
const claude=(told,result={content:"The user answered."})=>({turn:async({message,emit,options})=>{
  const said=content=>emit({type:"assistant",uuid:"a-"+content[0].type,parent_tool_use_id:null,message:{id:"m-"+content[0].type,model:"claude-test",content}}),input={questions:[RUNNER]};
  said([{type:"tool_use",id:"toolu_ask",name:"AskUserQuestion",input}]);
  const given=await options.canUseTool("AskUserQuestion",input,{toolUseID:"toolu_ask",signal:new AbortController().signal});told.push(given.updatedInput?.answers??given.message);
  emit({type:"user",uuid:"r-1",parent_tool_use_id:null,message:{role:"user",content:[{type:"tool_result",tool_use_id:"toolu_ask",...result}]}});
  said([{type:"text",text:"With that, then."}]);emit(claudeResult(message));
}});
const acp=(method,params)=>({prompts:[{steps:[{update:{sessionUpdate:"agent_message_chunk",content:{type:"text",text:"One thing first."}}},{request:{method,params}},{update:{sessionUpdate:"agent_message_chunk",content:{type:"text",text:"With that, then."}}}]}]});
const WAYS={
  claude:{stand:claude,answer:["vitest"],back:{[RUNNER.question]:"vitest"}},
  opencode:{stand:told=>({onPrompt:async({sessionID,emit,answered})=>{emit({type:"question.asked",properties:{id:"que_1",sessionID,questions:[RUNNER]}});told.push((await answered("que_1")).answers);return "With that, then."}}),answer:["vitest"],back:[["vitest"]]},
  cursor:{stand:()=>acp("cursor/ask_question",{toolCallId:"ask-1",title:"Runner",questions:[{id:"q",prompt:RUNNER.question,options:[{id:"node",label:"node --test"},{id:"vi",label:"vitest"}]}]}),answer:["vitest"]},
  grok:{stand:()=>acp("x.ai/ask_user_question",{questions:[{id:"q",question:RUNNER.question,options:RUNNER.options}]}),answer:["vitest"],header:"Question"},
  // Muse Code's stand-in asks a question of its own.
  muse:{stand:()=>({}),text:"Please ask question about the approach",question:"Which approach should I take?",header:"Approach",answer:["Broad"],picked:["Broad"],others:["Narrow"]},
  antigravity:{stand:()=>acp("session/request_permission",{sessionId:"$sessionId",toolCall:{toolCallId:"interaction_1",title:RUNNER.question,kind:"other",status:"pending"},options:[{optionId:"0",name:"node --test",kind:"allow_once"},{optionId:"1",name:"vitest",kind:"allow_once"}]}),answer:["1"],header:"Question"},
};

for(const [kind,{stand,text="Check parser.js",question:words=RUNNER.question,answer,back,header="Runner",picked=["vitest"],others=["node --test"]}] of Object.entries(WAYS))test(`REQUEST-KEPT-01: what ${kind} asks stays in its turn with the answer and the choices there were, live, after a reload and in the classic`,slow,async t=>{
  const told=[],w=await harnessWorld(t,kind,stand(told)),window=await w.open(answers(w.kind)),{threadId,turnId}=await w.send(window,w.draft("m-1",w.project,{text}));
  const card=await asked(window),[question]=card.params.questions,items=()=>window.frames.filter(frame=>frame.params?.item?.type==="question").map(frame=>frame.params.item);
  assert.equal(question.question,words);
  // The question stands in the turn from the moment it is asked, under the item its card names.
  assert.equal(card.params.turnId,turnId);assert.ok(items().length>0);for(const item of items())assert.deepEqual([item.id,item.state],[card.params.itemId,"waiting"]);
  window.reply(card.id,{answers:{[question.id]:{answers:answer}}});const turn=await w.ended(window,turnId);assert.equal(turn.status,"completed");
  if(back)assert.deepEqual(told,[back]);
  const want={type:"question",id:card.params.itemId,state:"answered",questions:[{header,question:words,answered:true,picked,others,said:"",files:[]}]},only=list=>list.filter(item=>item.type==="question");
  assert.deepEqual(only(turn.items),[want]);assert.deepEqual(items().at(-1),want);
  // Its own row is the only one there is of the harness's call.
  assert.equal(turn.items.filter(item=>/ask|question/i.test(`${item.type} ${item.tool??""}`)).length,1);
  const again=await w.open(answers(kind)),read=await again.request("thread/turns/list",{threadId,limit:5,itemsView:"full"});assert.deepEqual(only(read.data[0].items),[want]);
  const classic=w.store.get(threadId).turns.at(-1).items.find(item=>item.id===card.params.itemId);assert.equal(classic.type,"dynamicToolCall");assert.equal(classic.status,"completed");
  for(const frame of window.frames)assert.deepEqual(frameIssues(frame,{from:"server"}),[],JSON.stringify(frame).slice(0,600));
});

test("REQUEST-KEPT-01, REQUEST-QUESTION-01: a sketch Claude Code draws beside a choice reaches the card, and Claude Code is told that Trebell shows them",slow,async t=>{
  const w=await harnessWorld(t,"claude",claude([])),window=await w.open(answers(w.kind)),{turnId}=await w.send(window,w.draft("m-1",w.project)),card=await asked(window);
  assert.deepEqual(card.params.questions[0].options,[{label:"node --test",description:"Built in"},{label:"vitest",description:"Faster",preview:RUNNER.options[1].preview}]);
  assert.deepEqual(w.stand.calls[0].options.toolConfig,{askUserQuestion:{previewFormat:"markdown"}});
  window.reply(card.id,{answers:{q1:{answers:["vitest"]}}});await w.ended(window,turnId);
});

test("REQUEST-QUESTION-01: two choices of one name are told apart by what they answer with, and Cursor gets the one that was picked",slow,async t=>{
  const w=await harnessWorld(t,"cursor",acp("cursor/ask_question",{toolCallId:"ask-1",title:"Server",questions:[{id:"q",prompt:"Which server?",options:[{id:"eu-1",label:"Production"},{id:"us-1",label:"Production"},{id:"test",label:"Staging"}]}]})),window=await w.open(answers(w.kind)),{threadId,turnId}=await w.send(window,w.draft("m-1",w.project)),card=await asked(window);
  assert.deepEqual(card.params.questions[0].options.map(({label,value})=>[label,value]),[["Production (eu-1)","eu-1"],["Production (us-1)","us-1"],["Staging",undefined]]);
  window.reply(card.id,{answers:{q:{answers:["us-1"]}}});await w.ended(window,turnId);
  assert.deepEqual((await w.stand.fx.log()).find(entry=>entry.reply==="cursor/ask_question").message,{outcome:{outcome:"answered",answers:[{questionId:"q",selectedOptionIds:["us-1"]}]}});
  const {data:[turn]}=await window.request("thread/turns/list",{threadId,limit:1,itemsView:"full"});assert.deepEqual(turn.items.find(item=>item.type==="question").questions[0].picked,["Production (us-1)"]);
});

test("REQUEST-KEPT-01: an answer the harness's call failed with says why on the question, live and later, and one that went away unanswered has nothing to say",slow,async t=>{
  const failed={is_error:true,content:"The question tool stopped before it could read the answer."},w=await harnessWorld(t,"claude",claude([],failed)),window=await w.open(answers(w.kind));
  const notes=async(threadId,turn)=>{const read=await window.request("thread/turns/list",{threadId,limit:5,itemsView:"full"});return [turn,read.data.find(item=>item.id===turn.id)].map(({items})=>items.filter(item=>item.type==="question").map(item=>[item.state,item.note]))};
  const {threadId,turnId}=await w.send(window,w.draft("m-1",w.project)),card=await asked(window);window.reply(card.id,{answers:{q1:{answers:["vitest"]}}});
  for(const kept of await notes(threadId,await w.ended(window,turnId)))assert.deepEqual(kept,[["answered",failed.content]]);
  window.asked.length=0;const next=await w.send(window,w.draft("m-2",{threadId})),second=await asked(window);window.reply(second.id,{answers:{}});for(const kept of await notes(threadId,await w.ended(window,next.turnId)))assert.deepEqual(kept,[["unanswered",undefined]]);
  for(const frame of window.frames)assert.deepEqual(frameIssues(frame,{from:"server"}),[],JSON.stringify(frame).slice(0,600));
});

test("REQUEST-KEPT-01: a question whose turn is stopped reads unanswered, and the classic's row of it is over",slow,async t=>{
  const w=await harnessWorld(t,"grok",WAYS.grok.stand()),window=await w.open(answers(w.kind)),{threadId,turnId}=await w.send(window,w.draft("m-1",w.project)),card=await asked(window);
  await window.request("turn/interrupt",{threadId,turnId});const turn=await w.ended(window,turnId),read=await window.request("thread/turns/list",{threadId,limit:5,itemsView:"full"});
  for(const items of [turn.items,read.data[0].items])assert.deepEqual(items.filter(item=>item.type==="question").map(item=>[item.id,item.state,item.questions[0].answered,item.questions[0].others]),[[card.params.itemId,"unanswered",false,["node --test","vitest"]]]);
  const stored=w.store.get(threadId).turns.at(-1).items.find(item=>item.id===card.params.itemId);assert.notEqual(stored.status,"inProgress");
});
