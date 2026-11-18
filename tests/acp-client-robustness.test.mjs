// What an ACP client cannot handle no longer ends the server:
// an update a listener throws on, such as the relay's plan mapping did on a null entry, or a JSON line that is not a message, such as
// null, is dropped with one warning for each kind, without the update's values, and the client reads on. The throw was an unhandled
// rejection, which Node's default turns into the end of a Trebell server.
import test from "node:test";
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { PassThrough, Writable } from "node:stream";
import { AcpClient } from "../src/acp-client.mjs";
import { inlineAcpAgent, unhandledRejections, within } from "./fixtures/inline-acp-agent.mjs";
import { acpRelay, scriptedAcp, select } from "./fixtures/scripted-acp.mjs";

const LS=String.fromCharCode(0x2028);

test("an update a listener throws on is dropped with one warning for its kind, the next update arrives and nothing goes unhandled",{timeout:30000},async t=>{
  const rejections=unhandledRejections(t),updates=[],notifications=[];
  const {client,warnings}=await inlineAcpAgent(t,`
    if(m.method==="session/prompt"){
      const id=m.params.sessionId;
      update(id,{sessionUpdate:"plan",entries:[null]});
      update(id,{sessionUpdate:"plan",entries:[null]});
      update(id,{sessionUpdate:"agent_message_chunk",content:{type:"text",text:"after the plans"}});
      send({jsonrpc:"2.0",id:m.id,result:{stopReason:"end_turn"}});
    }
  `);
  // A listener that reads every plan entry, as the relay's plan mapping did, throws on a null entry.
  client.on("sessionUpdate",params=>{const update=params.update;if(update.sessionUpdate==="plan")update.entries.map(entry=>entry.content);updates.push(update)});
  client.on("notification",message=>notifications.push(message.params.update.sessionUpdate));
  await client.start();
  assert.deepEqual(await within(client.prompt("s",[{type:"text",text:"plan it"}]),8000,"the turn's answer"),{stopReason:"end_turn"});
  assert.deepEqual(updates,[{sessionUpdate:"agent_message_chunk",content:{type:"text",text:"after the plans"}}],"the update after the bad ones arrives");
  assert.deepEqual(notifications,["plan","plan","agent_message_chunk"],"each notification reaches its own listeners");
  assert.deepEqual(await rejections(),[]);
  assert.equal(warnings.length,1,"the same failure is told once");
  assert.equal(warnings[0].method,"session/update");
  assert.match(warnings[0].message,/^Dropped an ACP session\/update notification that Trebell could not handle: .*Cannot read properties of null/);
  assert.doesNotMatch(JSON.stringify(warnings[0]),/after the plans|entries/,"the warning carries none of the update's values");
});

test("a JSON line that is not a message, such as null, is dropped with a warning and the next message is read",{timeout:30000},async t=>{
  const rejections=unhandledRejections(t);
  const {client,warnings}=await inlineAcpAgent(t,`
    if(m.method==="session/prompt"){
      for(const line of ["null","42","[1,2]",JSON.stringify("text")])raw(line+String.fromCharCode(10));
      send({jsonrpc:"2.0",id:m.id,result:{stopReason:"end_turn"}});
    }
  `);
  await client.start();
  assert.deepEqual(await within(client.prompt("s",[{type:"text",text:"hi"}]),8000,"the turn's answer after the lines that are not messages"),{stopReason:"end_turn"});
  assert.deepEqual(await rejections(),[]);
  assert.deepEqual(warnings.map(warning=>[warning.message,warning.raw]),["null","42","[1,2]",JSON.stringify("text")].map(raw=>["ACP stdout contained JSON that is not a JSON-RPC message",raw]));
});

// Through the relay, as in a Trebell server: an update the relay throws on while it handles it was an unhandled rejection that ends the
// server; the update is dropped, and the rest of the turn, its reply with a line separator in it too, reaches the thread. The drop goes
// to the thread's trace and to the server's log, by its method and reason: the warning reached no one.
// The relay maps Cursor's plan with a null entry by leaving that entry out (agent-relay-acp-entries.test.mjs), so here the trace refuses
// the plan the relay shows, which throws in the relay as its mapping did.
const TRACE_REFUSED="The trace could not take this event";
test("a thread's turn goes on past an update the relay cannot handle, its reply keeps its line separator, and the drop is in the thread's trace",{timeout:60000},async t=>{
  const rejections=unhandledRejections(t);
  const chunk=text=>({update:{sessionUpdate:"agent_message_chunk",content:{type:"text",text}}});
  const fx=await scriptedAcp(t,{initialize:{protocolVersion:1,agentCapabilities:{loadSession:true}},sessionNew:{sessionId:"cursor-session",configOptions:[select("mode","mode","agent",["agent","plan","ask"]),select("model","model","default",[["default","Auto"]])]},prompts:[
    {steps:[chunk(`Read the file${LS}and the notes.`),{update:{sessionUpdate:"plan",entries:[null]}},{update:{sessionUpdate:"plan",entries:[null]}},chunk(" Both are fine.")]},
  ]});
  const logged=[],recorded=[],journal={record:entry=>{recorded.push(entry);return entry},recordProtocol:event=>{if(event?.method==="turn/plan/updated")throw new Error(TRACE_REFUSED);return null},list:()=>[]};
  const {rpc,next,threadStore}=await acpRelay(t,"cursor",fx,{log:message=>logged.push(String(message)),journal});
  const started=await rpc("thread/start",{cwd:fx.root,approvalPolicy:"on-request",sandbox:"workspace-write"});
  const completed=next(message=>message.method==="turn/completed");
  await rpc("turn/start",{threadId:started.thread.id,input:[{type:"text",text:"check the file"}]});
  const turn=(await completed).params.turn;
  assert.equal(turn.status,"completed");
  const reply=threadStore.get(started.thread.id).turns.at(-1).items.find(item=>item.type==="agentMessage");
  assert.equal(reply?.text,`Read the file${LS}and the notes. Both are fine.`);
  assert.deepEqual(await rejections(),[]);
  const dropped=recorded.filter(entry=>entry.name==="acp.message.dropped");
  assert.equal(dropped.length,1,"the drop is in the thread's trace, once for its kind");
  const [entry]=dropped;
  assert.deepEqual({threadId:entry.threadId,turnId:entry.turnId,runtime:entry.runtime,category:entry.category,status:entry.status,method:entry.data.method},{threadId:started.thread.id,turnId:turn.id,runtime:"cursor",category:"protocol",status:"warning",method:"session/update"});
  assert.equal(entry.data.reason,TRACE_REFUSED);
  assert.deepEqual(logged.filter(line=>line.includes("Dropped an ACP")),[`Cursor: Dropped an ACP session/update notification that Trebell could not handle: ${entry.data.reason}`],"and in the server's log");
  assert.doesNotMatch(JSON.stringify([dropped,logged]),/Both are fine|Read the file|entries/,"neither carries the update's values");
});


// An agent that closes its output but keeps running can answer nothing more: its waiting requests fail once it has had a moment to
// exit, instead of waiting for good (a prompt has no timer), and the connection ends as an exit ends it, so the session starts the
// agent again for the next turn. The agent is a stand-in process (spawnProcess, as a remote environment's transport is) whose output
// ends while it runs on.
function outputClosingAgent(){
  const child=new EventEmitter(),stdout=new PassThrough(),stderr=new PassThrough();let buffered="";
  const send=message=>stdout.write(JSON.stringify(message)+"\n");
  const stdin=new Writable({write(chunk,_encoding,done){
    buffered+=String(chunk);let at;
    while((at=buffered.indexOf("\n"))>=0){
      const message=JSON.parse(buffered.slice(0,at));buffered=buffered.slice(at+1);
      if(message.method==="session/prompt"){send({jsonrpc:"2.0",method:"session/update",params:{sessionId:message.params.sessionId,update:{sessionUpdate:"agent_message_chunk",content:{type:"text",text:"working"}}}});stdout.end()}
    }
    done();
  }});
  Object.assign(child,{stdin,stdout,stderr,pid:undefined,exitCode:null,signalCode:null,kill(){if(child.exitCode!==null)return;child.exitCode=0;queueMicrotask(()=>{child.emit("exit",0,null);child.emit("close",0,null)})}});
  queueMicrotask(()=>child.emit("spawn"));
  return child;
}
test("an agent that closes its output and keeps running fails the waiting prompt instead of hanging it",{timeout:30000},async t=>{
  const rejections=unhandledRejections(t),agent=outputClosingAgent();
  const client=new AcpClient({command:"output-closing-agent",spawnProcess:()=>agent,timeoutMs:20_000});
  t.after(()=>client.stop().catch(()=>{}));
  const updates=[],ended=new Promise(resolve=>client.once("terminated",resolve));
  client.on("sessionUpdate",params=>updates.push(params.update.sessionUpdate));
  await client.start();
  const outcome=await within(client.prompt("s",[{type:"text",text:"hi"}]).then(()=>"answered",error=>error),8000,"the prompt's end");
  assert.ok(outcome instanceof Error,"the prompt fails: "+String(outcome));
  assert.match(outcome.message,/^ACP runtime closed its output but kept running/);
  assert.equal(outcome.code,"ACP_OUTPUT_ENDED");
  assert.deepEqual(updates,["agent_message_chunk"],"what the agent sent before it closed its output arrived");
  assert.equal((await within(ended,2000,"the connection's end")).code,"ACP_OUTPUT_ENDED","the connection ends as an exit ends it");
  assert.equal(agent.exitCode,null,"the agent was still running");
  await assert.rejects(client.request("session/list",{}),/closed its output/,"a later request fails at once");
  await client.stop();
  assert.equal(agent.exitCode,0,"stop ends the agent that kept running");
  assert.deepEqual(await rejections(),[]);
});
