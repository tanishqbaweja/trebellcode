import test from "node:test";
import assert from "node:assert/strict";
import { OpenCode2AgentSession } from "../src/opencode2-agent-session.mjs";
import { eventually, fakeOpenCode2Client } from "./fixtures/fake-opencode2-client.mjs";

// P-harnesses-038: OpenCode 1.x says its list changed (todo.updated). OpenCode 2 only calls its own tool with the whole list.
test("OpenCode 2's to-do list is the turn's plan, without the to-dos it cancelled, and no step of the turn, unless OpenCode could not change it",async()=>{
  const fake=fakeOpenCode2Client(),updates=[];
  const session=new OpenCode2AgentSession({cwd:"/repo",serverUrl:"http://127.0.0.1:9",loadClient:fake.loadClient,onUpdate:params=>updates.push(params.update)});
  await session.start({});
  try{
    const turn=session.prompt([{type:"text",text:"Fix the parser"}]);
    await eventually(()=>fake.called("session.prompt").length===1);
    const tool=(type,id,data)=>fake.emit({type:`session.tool.${type}`,data:{sessionID:"ses_main",assistantMessageID:"msg_a1",id,...data}});
    const list=(id,todos,end="success")=>{tool("input.started",id,{name:"todowrite"});tool("called",id,{input:{todos},executed:false});tool(end,id,end==="success"?{content:[{type:"text",text:"ok"}],executed:true}:{error:{type:"unknown",message:"The list is locked."},executed:true})};
    list("one",[{content:"Read parser.js",status:"in_progress",priority:"high"},{content:"Fix it",status:"pending",priority:"medium"},{content:"Rewrite it",status:"cancelled",priority:"low"}]);
    list("two",[{content:"Read parser.js",status:"completed",priority:"high"},{content:"Fix it",status:"in_progress",priority:"medium"}]);
    list("three",[{content:"Lost",status:"pending",priority:"low"}],"failed");
    fake.emit({type:"session.execution.succeeded",data:{sessionID:"ses_main"}});await turn;
    assert.deepEqual(updates.filter(update=>update.sessionUpdate==="plan").map(update=>update.entries),[
      [{content:"Read parser.js",status:"in_progress",priority:"high"},{content:"Fix it",status:"pending",priority:"medium"}],
      [{content:"Read parser.js",status:"completed",priority:"high"},{content:"Fix it",status:"in_progress",priority:"medium"}],
    ]);
    const rows=id=>updates.filter(update=>update.toolCallId===id);assert.deepEqual([rows("one"),rows("two")],[[],[]]);
    assert.deepEqual(rows("three").map(row=>[row.status,row.rawOutput]),[["failed","The list is locked."]]);
  }finally{await session.close()}
});
