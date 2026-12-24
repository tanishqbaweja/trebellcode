// The timeline's own forms of a stored item (src/timeline-items.mjs, docs/ui-spec/15-wire.md WIRE-SHAPE-02): the stored thread and a
// classic window keep the item as the relay stored it.
import test from "node:test";
import assert from "node:assert/strict";
import { settledTurnItems, timelineItem, timelineItems } from "../src/timeline-items.mjs";
import { classicAnswer, classicFrame, segmentsAnswer, segmentsFrame } from "../src/text-segments.mjs";
import { frameIssues } from "../src/ui-protocol/index.mjs";
import { timelineRead } from "../src/window-hello.mjs";

const call=(id,tool,extra={})=>({type:"dynamicToolCall",id,namespace:"agent",tool,arguments:{},status:"completed",contentItems:null,success:true,rawOutput:{},...extra});
const list=(id,status,extra={})=>({type:"fileChange",id,status,changes:[],rawInput:{todos:[{content:"Tag the release",status:"pending"}]},rawOutput:"ok",...extra});
const message={type:"userMessage",id:"u",content:[{type:"text",text:"Go"}]};

test("WIRE-SHAPE-02: a harness's own notice is a notice for a window that reads segments, in frames and in reads, and the call it is stored as for every other",()=>{
  const hook=call("claude-notice:7","Blocked by the freeze-guard hook.",{rawOutput:{level:"warning"}}),limit=call("usage-limit:t1:five_hour:9","Used up until 2:30pm."),fallback=call("claude-notice:8","Went on with another model.");
  assert.deepEqual([hook,limit,fallback].map(timelineItem),[
    {type:"notice",id:hook.id,title:"Blocked by the freeze-guard hook.",tone:"warning"},{type:"notice",id:limit.id,title:"Used up until 2:30pm.",tone:"warning"},{type:"notice",id:fallback.id,title:"Went on with another model.",tone:"info"}]);
  const own=call("toolu_1","npm run watch"),elsewhere=call("claude-notice:9","read_file",{namespace:"trebell_workspace"});assert.equal(timelineItem(own),own);assert.equal(timelineItem(elsewhere),elsewhere);
  const frame={threadId:"t",turnId:"1",item:hook,completedAtMs:1};
  assert.equal(segmentsFrame("item/completed",frame).item.type,"notice");assert.deepEqual(frameIssues({method:"item/completed",params:segmentsFrame("item/completed",frame)},{from:"server"}),[]);
  assert.equal(classicFrame("item/completed",frame),frame);
  const page={data:[{id:"1",status:"completed",items:[message,hook]}],nextCursor:null};
  assert.deepEqual(segmentsAnswer("thread/turns/list",page).data[0].items.map(item=>item.type),["userMessage","notice"]);assert.equal(classicAnswer("thread/turns/list",page),page);
  assert.deepEqual(frameIssues({id:1,result:segmentsAnswer("thread/turns/list",page)},{from:"server",method:"thread/turns/list"}),[]);
});

test("WIRE-SHAPE-02, LEDGER-CONV-160: a to-do list an earlier build stored as a file change is no item of the timeline, unless it failed, and an edit stays an edit",()=>{
  const edit={type:"fileChange",id:"edit",status:"completed",changes:[{path:"CHANGELOG.md",kind:"update"}],rawInput:{file_path:"CHANGELOG.md"}},empty={type:"fileChange",id:"x",status:"completed",changes:[],rawInput:{}};
  for(const status of ["completed","inProgress",undefined])assert.equal(timelineItem(list("todo",status)),null,String(status));
  assert.deepEqual(timelineItem(edit),{type:"fileChange",id:"edit",status:"completed",changes:[{path:"CHANGELOG.md",kind:"update"}]});assert.equal(timelineItem(empty),empty);
  const failed=list("todo-bad","failed",{rawOutput:"InputValidationError"});
  assert.deepEqual(timelineItems([list("todo-1","completed"),edit,failed]).map(item=>[item.id,item.type,item.tool??null,item.status]),[["edit","fileChange",null,"completed"],["todo-bad","dynamicToolCall","TodoWrite","failed"]]);
  assert.deepEqual([timelineItem(failed).does,timelineItem(failed).answer],[{act:"todo"},"InputValidationError"]);
  const same=[message,empty];assert.equal(timelineItems(same),same);
  const turn={id:"1",status:"completed",items:[message,list("todo-1","completed")]};assert.equal(classicAnswer("thread/turns/list",{data:[turn]}).data[0],turn);
});

test("WIRE-SHAPE-02, LEDGER-CONV-242: a read of an ended turn says a step runs on past it only while something follows that work",()=>{
  const step=(extra={})=>call("bg","npm run watch",{status:"inProgress",runsPastTurn:true,...extra}),read=(status,items)=>timelineRead("thread/turns/list",{data:[{id:"1",status,items}],nextCursor:null}).data[0].items;
  assert.deepEqual(read("completed",[message,step({stillRunning:true})])[1].runsPastTurn,true);
  assert.equal(Object.hasOwn(read("completed",[message,step()])[1],"runsPastTurn"),false);assert.equal(read("completed",[message,step()])[1].status,"inProgress","the step settles with its turn, as every step does");
  assert.equal(Object.hasOwn(read("interrupted",[step()])[0],"runsPastTurn"),false);
  assert.equal(read("inProgress",[step()])[0].runsPastTurn,true,"a running turn's step is the turn's own");
  const done=[step({status:"completed"})];assert.equal(settledTurnItems(done),done);
});
