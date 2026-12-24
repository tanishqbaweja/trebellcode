import test from "node:test";
import assert from "node:assert/strict";
import { answerNotTaken, askedQuestions, questionItem, storedQuestion } from "../src/asked-questions.mjs";
import { questionItem as questionSchema } from "../src/ui-protocol/items.mjs";

const RUNNER={id:"q1",header:"Test runner",question:"Which runner should the new test use?",options:[{label:"node --test",description:"Built in"},{label:"vitest",value:"runner-2"},"jest"]};
const CHECKS={id:"q2",header:"",question:"Which checks?",allowMultiple:true,options:[{label:"Types"},{label:"Lint"},{label:"Tests"}]};

test("REQUEST-KEPT-01: what the thread keeps of a question is its words, the choice picked, the other choices, the person's own words and the names of their files",()=>{
  assert.deepEqual(askedQuestions([RUNNER]),{state:"waiting",questions:[{header:"Test runner",question:RUNNER.question,answered:false,picked:[],others:["node --test","vitest","jest"],said:"",files:[]}]});
  // A window answers with a choice's value where it has one, with several of them, with words, and with its files under a line of their own.
  const answers={q1:{answers:["runner-2","But keep the old one.\nUntil May."]},q2:{answers:["Types","Tests","Attached files:\n- H:/a/1766580000000-0a1b2c3d-run.log\n- C:\\docs\\plan.docx, readable as text at C:\\docs\\plan.docx.txt"]}};
  assert.deepEqual(askedQuestions([RUNNER,CHECKS],answers),{state:"answered",questions:[
    {header:"Test runner",question:RUNNER.question,answered:true,picked:["vitest"],others:["node --test","jest"],said:"But keep the old one.\nUntil May.",files:[]},
    {header:"",question:"Which checks?",answered:true,picked:["Types","Tests"],others:["Lint"],said:"",files:["run.log","plan.docx"]},
  ]});
  // The relay's sessions get the answers as plain lists or one string; a question left out of them was not answered.
  assert.deepEqual(askedQuestions([RUNNER,CHECKS],{q2:"Lint"}).questions.map(question=>[question.answered,question.picked]),[[false,[]],[true,["Lint"]]]);
});

test("REQUEST-KEPT-01: a question that went away, or whose turn ended while it waited, reads unanswered, and a secret answer is kept nowhere",()=>{
  for(const answers of [null,{},{q1:{answers:[]}},{q1:{answers:["  "]}}])assert.equal(askedQuestions([RUNNER],answers).state,"unanswered");
  const waiting=askedQuestions([RUNNER]);
  assert.equal(questionItem({id:"i",status:"inProgress",asked:waiting}).state,"waiting");
  for(const status of ["stopped","completed","failed"])assert.equal(questionItem({id:"i",status,asked:waiting}).state,"unanswered");
  const key=askedQuestions([{id:"k",question:"The key?",secret:true}],{k:{answers:["sk-private"]}});
  assert.deepEqual(key,{state:"answered",questions:[{header:"",question:"The key?",answered:true,picked:[],others:[],said:"",files:[],secret:true}]});
  for(const kept of [storedQuestion("i",key),questionItem({id:"i",status:"completed",asked:key})])assert.doesNotMatch(JSON.stringify(kept),/sk-private/);
});

test("REQUEST-KEPT-01, WIRE-SHAPE-02: the kept question is an item of the timeline's own kind, and a finished call with its words in the classic",()=>{
  const waiting=storedQuestion("question-1",askedQuestions([RUNNER])),answered=storedQuestion("question-1",askedQuestions([RUNNER],{q1:{answers:["runner-2"]}}));
  assert.deepEqual([waiting.type,waiting.namespace,waiting.tool,waiting.status,waiting.rawOutput],["dynamicToolCall","agent","Asked: Which runner should the new test use?","inProgress",""]);
  assert.deepEqual([answered.status,answered.success,answered.textOutput,answered.rawOutput],["completed",true,true,"Which runner should the new test use?\nvitest"]);
  assert.equal(storedQuestion("i",askedQuestions([RUNNER,CHECKS],null)).tool,"Asked 2 questions");assert.match(storedQuestion("i",askedQuestions([RUNNER,CHECKS],null)).rawOutput,/Not answered\n\nWhich checks\?\nNot answered$/);
  for(const item of [waiting,answered])assert.deepEqual(questionSchema.parse(questionItem(item)),questionItem(item));
});

test("REQUEST-KEPT-01: what a thread keeps of one request is bounded",()=>{
  const {questions}=askedQuestions(Array.from({length:30},(_,index)=>({id:"q"+index,question:"w".repeat(9000),options:Array.from({length:80},()=>({label:"l".repeat(900)}))})),{q0:{answers:["s".repeat(90_000)]}});
  assert.equal(questions.length,20);assert.equal(questions[0].question.length,4001);assert.equal(questions[0].others.length,50);assert.equal(questions[0].others[0].length,401);assert.equal(questions[0].said.length,20_001);
});

test("REQUEST-KEPT-01: a call that failed with its answer says why, cut to a length, and says it plainly where its harness gives no words",()=>{
  const answered=askedQuestions([RUNNER],{q1:{answers:["jest"]}}),noted=answerNotTaken(answered,"The form was gone.");
  assert.deepEqual(noted,{...answered,note:"The form was gone."});assert.equal(answerNotTaken(noted,"Something else."),noted,"the first reason stands");
  assert.equal(answerNotTaken(answered,"x".repeat(600)).note.length,501);assert.equal(answerNotTaken(answered,"").note,"The agent did not get this answer.");
  for(const other of [askedQuestions([RUNNER]),askedQuestions([RUNNER],null),null])assert.equal(answerNotTaken(other,"The form was gone."),other);
  assert.equal(questionSchema.parse(questionItem({id:"i",status:"failed",asked:noted})).note,"The form was gone.");
});
