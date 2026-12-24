// How a Codex thread's turns end, and what is told of them (docs/ui-spec/15-wire.md WIRE-CODEX-01), the whole way through the real server with a
// stand-in Codex (fixtures/codex-world.mjs): live, in a window opened later, and read back after Trebell started again.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { clean, codexWorld, texts } from "./fixtures/codex-world.mjs";
import { frameIssues } from "../src/ui-protocol/index.mjs";

const world=(t,...given)=>codexWorld(end=>t.after(end),...given),slow={timeout:90_000};
const newest=async(window,threadId)=>(await window.request("thread/turns/list",{threadId,limit:1,sortDirection:"desc",itemsView:"full"})).data[0];
const notices=turn=>turn.items.filter(item=>item.type==="notice").map(item=>item.title);
const SETTLED=["completed","failed","declined","stopped"];

test("WIRE-CODEX-01, LEDGER-CONV-62: a turn one of the person's hooks stopped says which hook and why, and an MCP server that did not start says so in the thread, also to a window opened later",slow,async t=>{
  const hook={run:{id:"hook-1",eventName:"userPromptSubmit",source:"project",status:"stopped",entries:[{kind:"stop",text:"Commit messages must name a ticket."}]}};
  const w=await world(t,{mcpFailure:"linear",steps:[{say:"On it.",phase:"commentary"},{tell:"hook/completed",params:hook},{stopped:true}]}),window=await w.open(),sent=await w.send(window,w.draft("m-1",w.project)),{threadId}=sent;
  const says="The project's UserPromptSubmit hook stopped this turn: Commit messages must name a ticket.",missing='The MCP server "linear" did not start: spawn ENOENT. Its tools are not available in this thread.';
  // What was said stands where it came, read back too: before the turn's work, under the message.
  const order=turn=>turn.items.map(item=>item.type),live=await w.ended(window,sent.turnId);assert.deepEqual([live.status,live.error,notices(live),order(live)],["cancelled",{message:says},[missing],["userMessage","notice","textSegment"]]);
  await window.close();const later=await w.open(),read=await newest(later,threadId);assert.deepEqual([read.status,read.error,notices(read),order(read)],["cancelled",{message:says},[missing],order(live)]);
  await w.restart();const again=await newest(await w.open(),threadId);assert.deepEqual([again.status,again.error,notices(again),order(again)],["cancelled",{message:says},[missing],order(live)]);
  clean(window,frameIssues);
});

test("WIRE-CODEX-01, LEDGER-CONV-63, LEDGER-CONV-194: retries that ran out on HTTP 429 end the turn as a usage limit, live and read back, and on a 500 as a plain error",slow,async t=>{
  const out=(status,said)=>[{say:"Trying.",phase:"commentary"},{fail:said,info:{responseTooManyFailedAttempts:{httpStatusCode:status}}}];
  const w=await world(t,{scripts:{Limit:out(429,"exceeded retry limit, last status: 429 Too Many Requests"),Server:out(500,"exceeded retry limit, last status: 500 Internal Server Error")}}),window=await w.open();let target=w.project;
  for(const [index,[words,limited]] of [["Limit",true],["Server",false]].entries()){
    const sent=await w.send(window,w.draft("m-"+index,target,{text:words}));target={threadId:sent.threadId};
    for(const turn of [await w.ended(window,sent.turnId),await newest(window,sent.threadId)]){
      assert.equal(turn.status,"failed");assert.equal(turn.error.usageLimit===true,limited,words);assert.match(turn.error.message,limited?/Usage/:/500/);assert.deepEqual(texts(turn),[["commentary","Trying."]]);
    }
  }
  clean(window,frameIssues);
});

test("WIRE-CODEX-01, LEDGER-CONV-100: a window that opens the thread while its turn runs and fails gets each step and the failure once, with nothing left running",slow,async t=>{
  const w=await world(t,{steps:[{think:["Reading"]},{run:"node --test",output:"1 failed\n",exit:1},{run:"npm publish",output:"Sending",hold:"go"},{fail:"The model went away"}]}),window=await w.open(),sent=await w.send(window,w.draft("m-1",w.project,{permissionMode:"edits"})),{threadId}=sent;
  await window.waitFor(frame=>frame.method==="item/commandExecution/outputDelta"&&frame.params.delta.includes("Sending"));
  const other=await w.open(),{liveTurn}=await other.request("trebell/thread/view",{threadId});assert.deepEqual(liveTurn.items.filter(item=>item.type==="commandExecution").map(item=>item.status),["failed","inProgress"]);
  await w.release("go");const turn=await w.ended(other,sent.turnId),page=await newest(other,threadId);
  for(const read of [turn,page]){
    assert.deepEqual(read.items.map(item=>item.type),["userMessage","reasoning","commandExecution","commandExecution"]);assert.equal(new Set(read.items.map(item=>item.id)).size,4);
    assert.ok(read.items.every(item=>item.status===undefined||SETTLED.includes(item.status)));assert.deepEqual([read.status,read.error.message],["failed","The model went away"]);
  }
  assert.equal(other.frames.filter(frame=>frame.method==="turn/completed").length,1);assert.equal((await other.request("trebell/thread/view",{threadId})).liveTurn,undefined);clean(other,frameIssues);
});

test("WIRE-CODEX-01, LEDGER-CONV-101: a thread whose turn Codex no longer runs opens at rest with that turn stopped, and takes the next message",slow,async t=>{
  const w=await world(t,{}),window=await w.open(),sent=await w.send(window,w.draft("m-1",w.project)),{threadId}=sent;await w.ended(window,sent.turnId);await w.restart();
  const file=join(w.root,"threads",threadId+".json"),stored=JSON.parse(await readFile(file,"utf8"));
  await writeFile(file,JSON.stringify({...stored,turns:[...stored.turns,{id:"left",status:"inProgress",startedAt:null,items:[{type:"userMessage",id:"user-left",clientId:null,content:[{type:"text",text:"Was in line"}]}]}]}));
  const again=await w.open(),{thread,liveTurn}=await again.request("trebell/thread/view",{threadId});assert.deepEqual([thread.status.type,liveTurn],["idle",undefined]);
  const left=await newest(again,threadId);assert.deepEqual([left.id,left.status],["left","cancelled"]);
  const next=await w.send(again,w.draft("m-2",{threadId},{text:"Go on"}));assert.equal(next.state,"done",JSON.stringify(next));assert.deepEqual(texts(await w.ended(again,next.turnId)),[["final","Checked."]]);
});

test("WIRE-CODEX-01, WIRE-FEED-03: a turn that is over before Codex answers the request that started it leaves the thread at rest, and the next message goes",slow,async t=>{
  const w=await world(t,{lateAnswer:true,scripts:{Out:[{fail:"Out of credit"}]}}),window=await w.open(),sent=await w.send(window,w.draft("m-1",w.project,{text:"Out of it"})),{threadId}=sent;assert.equal(sent.state,"done",JSON.stringify(sent));
  assert.equal((await newest(window,threadId)).error.message,"Out of credit");assert.equal((await window.request("trebell/thread/view",{threadId})).thread.status.type,"idle");
  assert.equal((await window.request("trebell/threads/list",{})).threads[0].run,"idle");
  const next=await w.send(window,w.draft("m-2",{threadId}));assert.equal(next.state,"done",JSON.stringify(next));assert.deepEqual(texts(await newest(window,threadId)),[["final","Checked."]]);clean(window,frameIssues);
});

test("WIRE-CODEX-01, LEDGER-CONV-67: a thread's history comes a page at a time, newest first, older turns only as they are asked for, each whole",slow,async t=>{
  const w=await world(t,{steps:[{run:"node --test",output:"ok\n"},{say:"Checked."}]}),window=await w.open();let target=w.project;const ids=[];
  for(const [index,words] of ["One","Two","Three"].entries()){const sent=await w.send(window,w.draft("m-"+index,target,{text:words,permissionMode:"edits"}));target={threadId:sent.threadId};await w.ended(window,sent.turnId);ids.push(sent.turnId)}
  const {threadId}=target;await w.restart();const again=await w.open();await again.request("trebell/thread/view",{threadId});assert.equal((await w.requests("thread/turns/list")).length,0,"opening reads no turn by itself");
  const page=cursor=>again.request("thread/turns/list",{threadId,limit:2,sortDirection:"desc",itemsView:"full",...(cursor?{cursor}:{})}),first=await page(),second=await page(first.nextCursor);
  assert.deepEqual([first.data.map(turn=>turn.id),second.data.map(turn=>turn.id),second.nextCursor],[[ids[2],ids[1]],[ids[0]],null]);
  for(const turn of [...first.data,...second.data])assert.deepEqual(turn.items.map(item=>item.type),["userMessage","commandExecution","textSegment"]);
  assert.deepEqual((await w.requests("thread/turns/list")).map(({params})=>[params.limit,Boolean(params.cursor)]),[[2,false],[2,true]]);
});

test("LEDGER-REC-5: a Codex that cannot start fails the message with what it said, holds nothing up, and the same message goes once Codex starts",slow,async t=>{
  const w=await world(t,{broken:"config.toml has an unknown key: spede"}),window=await w.open(),first=await w.send(window,w.draft("m-1",w.project));
  // Codex's models are read before a thread is made: the draft comes back with why.
  assert.deepEqual([first.reason,first.draft.text],["refused","Check parser.js"]);assert.match(first.error.message,/unknown key: spede\. Send the message again/);assert.deepEqual((await window.request("trebell/threads/list",{})).threads,[],"no empty thread is left behind");
  await w.script({});const second=await w.send(window,w.draft("m-2",w.project));assert.equal(second.state,"done",JSON.stringify(second));assert.deepEqual(texts(await w.ended(window,second.turnId)),[["final","Checked."]]);
});
