import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import * as relay from "../src/agent-relay.mjs";
import { frameIssues } from "../src/ui-protocol/index.mjs";
import { claudeTurn } from "./fixtures/relay-golden-scenarios.mjs";
import { claudeResult } from "./fixtures/scripted-claude-sdk.mjs";
import { catchUp, EVERY_FEATURE, openWindow } from "./fixtures/timeline-window.mjs";

// WIRE-SEGMENT-01, WIRE-STREAM-01, WIRE-STREAM-02, WIRE-RESUME-01. Only the real SDK's inputs are scripted. The test
// releases each part after the windows have seen the preceding part, so a replay at the end cannot pass as streaming.
test("Claude Code on the GUI relay: a window rejoining halfway through the answer gets one copy after the thought, commentary and command",{timeout:60_000},async t=>{
  const root=await mkdtemp(join(tmpdir(),"trebell-claude-stretches-"));
  const scenario=await claudeTurn.open({root});
  const server=createServer((_req,res)=>{res.writeHead(404);res.end()});
  const agent=relay.attachAgentRelay(server,{...scenario.relayOptions,terminals:{},version:"fixture",harnessTextSegments:relay.GUI_RELAY_TEXT_SEGMENTS});
  const windows=[];
  t.after(async()=>{
    for(const window of windows)window.close();
    await agent.close();await new Promise(resolve=>server.close(resolve));
    await scenario.close();await rm(root,{recursive:true,force:true,maxRetries:8,retryDelay:100});
  });
  await new Promise((resolve,reject)=>server.listen(0,"127.0.0.1",resolve).once("error",reject));
  async function connect(hello){
    const window=await openWindow(`ws://127.0.0.1:${server.address().port}/api/agent/ws`,hello);
    windows.push(window);return window;
  }
  const classic=await connect(),next=await connect(EVERY_FEATURE);
  const identified=await connect({protocol:EVERY_FEATURE.protocol,accepts:["timeline","streamIdentity"],answers:[]});
  const started=Promise.withResolvers();
  scenario.onTurn(call=>started.resolve(call));
  const {thread:{id:threadId}}=await classic.request("thread/start",{cwd:scenario.repo,model:"default",permissionProfile:"full"});
  const {turn:{id:turnId}}=await classic.request("turn/start",{threadId,input:[{type:"text",text:"List the files"}]});
  const {message,emit}=await started.promise;
  const stream=event=>emit({type:"stream_event",parent_tool_use_id:null,event});
  const begin=(id,index,type)=>{
    stream({type:"message_start",message:{id}});
    stream({type:"content_block_start",index,content_block:{type}});
  };
  const say=(text,index=0)=>stream({type:"content_block_delta",index,delta:{type:"text_delta",text}});
  const snapshot=(id,content)=>emit({type:"assistant",uuid:`answer-${id}`,parent_tool_use_id:null,message:{id,model:"claude-test",content}});
  const delta=frame=>frame.method==="item/agentMessage/delta";
  const note="Checking the folder.",thought="Look for source files.",prefix="Found 📁",answer=prefix+" and one file.";
  begin("first",0,"thinking");
  stream({type:"content_block_delta",index:0,delta:{type:"thinking_delta",thinking:thought}});
  const reason=await next.waitFor(frame=>frame.method==="item/reasoning/textDelta");
  assert.equal(reason.params.delta,thought);assert.equal(reason.params.offset,0);
  stream({type:"content_block_stop",index:0});stream({type:"content_block_start",index:1,content_block:{type:"text"}});
  say(note,1);
  const intro=await next.waitFor(delta);
  assert.equal(intro.params.itemId,`segment-${turnId}-1`);
  assert.equal(intro.params.delta,note);assert.equal(intro.params.offset,0);
  stream({type:"content_block_stop",index:1});
  snapshot("first",[{type:"thinking",thinking:thought},{type:"text",text:note},{type:"tool_use",id:"list",name:"Bash",input:{command:"ls"}}]);
  await next.waitFor(frame=>frame.method==="item/started"&&frame.params.item.id==="list");
  emit({type:"user",uuid:"output",parent_tool_use_id:null,message:{role:"user",content:[{type:"tool_result",tool_use_id:"list",content:"parser.js"}]}});
  await next.waitFor(frame=>frame.method==="item/completed"&&frame.params.item.id==="list");
  begin("second",0,"text");say(prefix);
  const last=await next.waitFor(frame=>delta(frame)&&frame.params.delta.includes(prefix));
  const itemId=`segment-${turnId}-2`;
  assert.equal(last.params.itemId,itemId);assert.equal(last.params.offset,0);
  const rejoined=await connect(EVERY_FEATURE),resume=rejoined.send("thread/resume",{threadId,excludeTurns:true});
  const {liveTurn,trebellLiveReply}=await resume.answer;
  assert.equal(trebellLiveReply,undefined);assert.equal(liveTurn.id,turnId);
  assert.deepEqual(liveTurn.items.map(item=>item.id),[`user-${turnId}`,reason.params.itemId,intro.params.itemId,"list",itemId]);
  const open=liveTurn.items.at(-1);
  assert.equal(open.phase,null);assert.equal(open.text.trim(),prefix);
  assert.deepEqual(await rejoined.request("trebell/item/read",{threadId,turnId,itemId}),{item:open,open:true,turnStatus:"inProgress"});
  say(answer.slice(prefix.length));stream({type:"content_block_stop",index:0});
  const rest=await rejoined.waitFor(delta);
  assert.equal(rest.params.offset,open.text.length);assert.equal(rest.params.itemId,itemId);
  assert.equal(rest.params.delta,answer.slice(prefix.length));
  snapshot("second",[{type:"text",text:answer}]);emit(claudeResult(message,{result:answer}));
  for(const window of windows)await window.waitFor(frame=>frame.method==="turn/completed"&&frame.params.turn.id===turnId);
  const recovered=catchUp(rejoined,resume.id,turnId);
  assert.deepEqual(recovered.outcomes,[{id:itemId,outcome:"append"}]);
  const read=async window=>(await window.request("thread/read",{threadId})).thread.turns.at(-1).items;
  const items=await read(next),plain=await read(classic);
  assert.deepEqual(items,await read(rejoined));
  assert.deepEqual(items.map(item=>item.id),liveTurn.items.map(item=>item.id));
  assert.equal(items[1].content.join(""),thought);
  assert.equal(items[2].phase,"commentary");assert.equal(items[2].text,note);
  assert.equal(items[4].phase,"final");assert.equal(items[4].text.trim(),answer);
  assert.equal(recovered.held.get(itemId),items[4].text);
  const merged=plain.find(item=>item.type==="agentMessage");
  assert.equal(merged.text,note+"\n\n"+answer);
  assert.equal(classic.frames().filter(delta).map(frame=>frame.params.delta).join(""),merged.text);
  assert.ok(classic.frames().filter(delta).every(frame=>!("itemId" in frame.params)&&!("offset" in frame.params)));
  let joined="";
  for(const {params} of identified.frames().filter(delta)){
    assert.equal(params.itemId,merged.id);assert.equal(params.offset,joined.length);joined+=params.delta;
  }
  assert.equal(joined,merged.text);
  assert.deepEqual(await read(identified),plain);
  for(const item of [items[2],items[4]]){
    assert.equal(item.reply.itemId,merged.id);
    assert.equal(merged.text.slice(item.reply.offset,item.reply.offset+item.text.length),item.text);
  }
  assert.equal(plain.some(item=>item.type==="textSegment"),false);
  assert.equal(classic.frames().some(frame=>frame.params?.item?.type==="textSegment"),false);
  for(const frame of next.frames().filter(frame=>frame.params?.turnId===turnId)){
    assert.deepEqual(frameIssues(frame,{from:"server"}),[],frame.method);
    assert.notEqual(frame.params?.item?.type,"agentMessage");
    if(delta(frame))assert.ok([intro.params.itemId,itemId].includes(frame.params.itemId));
  }
});
