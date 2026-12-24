// The task list an ACP harness keeps with a tool of its own is its turn's plan (src/acp-task-list.mjs, WIRE-PLAN-01).
import test from "node:test";
import assert from "node:assert/strict";
import { AcpTaskList } from "../src/acp-task-list.mjs";

test("WIRE-PLAN-01: a list a harness gives its own tool is the plan's steps, without what it gave up, and any other call is none",()=>{
  const list=new AcpTaskList({runtime:"antigravity",cwd:"/work"}),given={title:"Update tasks",rawInput:{todos:[{content:"Read the parser",status:"completed"},{description:"Fix the offsets",status:"in_progress"},{title:"Write a test"},{content:"Rewrite it",status:"cancelled"}]}};
  assert.deepEqual(list.take("a",given),{steps:[{content:"Read the parser",status:"completed"},{content:"Fix the offsets",status:"in_progress"},{content:"Write a test",status:"pending"}],shown:false});
  assert.deepEqual(list.take("a",{...given,status:"completed"}),{steps:null,shown:false},"the plan is told once, and its call is no step");
  assert.deepEqual(list.take("b",{title:"write_tasks",rawInput:{tasks:[{title:"One",status:"done"}]}}).steps,[{content:"One",status:"completed"}]);
  // A call that came without its list has its step already.
  assert.equal(list.take("c",{title:"Update tasks"}),null);assert.deepEqual(list.take("c",given).shown,true);
  assert.equal(list.take("a",{...given,status:"failed"}),null,"one that failed is a step that says so");
  for(const frame of [{title:"Run jobs",rawInput:{tasks:[{title:"build"}]}},{title:"npm test",kind:"execute",rawInput:{command:"npm test"}},{title:"x",rawInput:{todos:["One"]}},{},null])assert.equal(list.take("d",frame),null,JSON.stringify(frame));
});

test("WIRE-PLAN-01: Antigravity's checklist file is its plan, as each of its calls changes it, and a task.md of the project's is a file like any other",()=>{
  const list=new AcpTaskList({runtime:"antigravity",cwd:"/work"}),path="/home/ada/.gemini/brain/c1/task.md",whole="# Fix the parser\n- [x] Read it\n- [ ] Fix the offsets\n  - [ ] Write a test\n";let call=0;
  const edit=(oldText,newText)=>{const id=String(++call),frame={title:"Edit task.md",kind:"edit",status:"in_progress",content:[{type:"diff",path,...(oldText===null?{}:{oldText}),newText}]},said=list.take(id,frame);assert.deepEqual(list.take(id,{...frame,status:"completed"}),{steps:null,shown:false},"each frame of a call says the same");return said.steps};
  assert.deepEqual(edit(null,whole),[{content:"Read it",status:"completed"},{content:"Fix the offsets",status:"pending"},{content:"Write a test",status:"pending"}]);
  assert.deepEqual(edit("- [ ] Fix the offsets","- [/] Fix the offsets").map(step=>step.status),["completed","in_progress","pending"]);
  assert.deepEqual(list.take("r",{title:"Run replace_file_content?",kind:"edit",status:"pending",rawInput:{TargetFile:path,TargetContent:"  - [ ] Write a test",ReplacementContent:"  - [x] Write a test"}}).steps.map(step=>step.status),["completed","in_progress","completed"]);
  assert.equal(list.take("p",{kind:"edit",content:[{type:"diff",path:"/work/task.md",newText:whole}]}),null);
  assert.equal(new AcpTaskList({runtime:"cursor",cwd:"/work"}).take("p",{kind:"edit",content:[{type:"diff",path,newText:whole}]}),null);
});
