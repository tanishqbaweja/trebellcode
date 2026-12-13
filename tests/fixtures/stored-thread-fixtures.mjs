// Stored threads for the tests of every reader of a stored thread (tests/stored-thread-readers.test.mjs): what each reader gives for
// them is kept as golden files (tests/goldens/stored-readers/), so a change to how threads are stored shows as a change to a golden.
// One thread of Trebell Native and one of a relay harness (OpenCode), as the relay stores them, with tool items of each kind those
// harnesses make, a compaction, a reply a restart cut off, a message steered in, a stopped turn, a failed one, a session handed over
// and a turn still running; and a Claude Code session's history as the history import reads it. Every id, text and time is fixed, so
// a reader gives the same output on every run.
import assert from "node:assert/strict";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { GOLDEN_EPOCH_MS } from "./relay-golden-recorder.mjs";
import { SqliteAgentThreadStore } from "../../src/sqlite-agent-thread-store.mjs";
import { storedTextSegment } from "../../src/text-segments.mjs";

// The threads were worked an hour before the relay recordings' clock starts (relay-golden-recorder.mjs), so a stamp a recording makes
// reads later than every stamp a fixture holds. A test on the real clock gives a start of its own (startS, in seconds), so the turn it
// adds comes after the fixture's.
const START_S=GOLDEN_EPOCH_MS/1000-3600;
const clock=(startS=START_S)=>({at:seconds=>startS+seconds,atMs:seconds=>(startS+seconds)*1000});
export const STORED_GOLDENS_URL=new URL("../goldens/stored-readers/",import.meta.url);

const text=value=>[{type:"text",text:value}];
const reply=(turnId,value)=>({type:"agentMessage",id:`assistant-${turnId}`,text:value,phase:null,memoryCitation:null,delivery:null,questions:null});
// A Trebell tool's call as the relay stores Native's (handleUpdate's dynamic tool items), its output as the model read it.
function nativeCall(id,namespace,tool,args,output,{status="completed",success=true}={}){
  const rawOutput=typeof output==="string"?output:output??undefined;
  return {
    type:"dynamicToolCall",id,namespace,tool,arguments:args,status,
    contentItems:output==null?null:[{type:"inputText",text:typeof output==="string"?output:JSON.stringify(output)}],
    success:status==="completed"?success:null,durationMs:null,locations:[],...(rawOutput===undefined?{}:{rawOutput}),
  };
}

export const NATIVE_THREAD_ID="thread-native-fixture";
export const RELAY_THREAD_ID="thread-relay-fixture";
// The words the search readers are asked for: words of the person's messages and of the replies, and words that only the model's
// text between tool calls holds (its commentary, and text it replaced), which no search finds.
export const NATIVE_SEARCH_TERMS=["range","suite","then the tests","suite under","with tap","node:test"];
export const RELAY_SEARCH_TERMS=["verbose","README","before I edit","flag style","CLI tests"];

// Trebell Native, in a project: a turn compacted away (the compaction's brief stands in for it when the thread's history is rebuilt for
// the model), a turn that read, edited, tested and started a watcher, a turn a Trebell restart cut off and its continuation finished
// (the reply the restart cut off kept as a reply of its own), and a stopped turn whose write was still running and into which the
// person steered a message.
export function nativeFixtureThread({cwd,startS}){
  const {at,atMs}=clock(startS);
  const n1=[
    {type:"userMessage",id:"user-turn-n1",clientId:null,content:text("Where is range defined?")},
    nativeCall("call-n1-search","trebell_repo","search_symbols",{query:"range"},"src/range.mjs:1 export function range(start,end)"),
    reply("turn-n1","range is defined in src/range.mjs, on its first line."),
  ];
  const n2=[
    {type:"userMessage",id:"user-turn-n2",clientId:null,content:[...text("Fix the off-by-one bug in src/range.mjs so range(1,3) includes 3."),{type:"mention",path:`${cwd}/notes/range-bug.md`,name:"range-bug.md"}]},
    {type:"context",id:"context-packet-n2",status:"completed",title:"Trebell context · 2 files · ~310 tokens",files:2,tokens:310},
    {type:"reasoning",id:"reasoning-n2-1",summary:["Reading the loop's bounds"],content:[]},
    nativeCall("call-n2-read","trebell_workspace","read_file",{path:"src/range.mjs"},{path:`${cwd}/src/range.mjs`,content:"export function range(start,end){\n  const out=[];\n  for(let i=start;i<end;i++)out.push(i);\n  return out;\n}\n"}),
    nativeCall("call-n2-edit","trebell_workspace","replace_text",{path:"src/range.mjs",old:"i<end",new:"i<=end"},"Replaced 1 occurrence in src/range.mjs."),
    nativeCall("call-n2-test","trebell_terminal","run",{command:"npm test"},{exitCode:0,stdout:"14 passing\n",stderr:""}),
    nativeCall("call-n2-watch","trebell_process","start",{command:"npm run watch"},{handle:"p3",status:"running"}),
    reply("turn-n2","The loop in src/range.mjs now includes end, so range(1,3) returns [1, 2, 3], and the 14 tests pass."),
  ];
  const n3=[
    {type:"userMessage",id:"user-turn-n3",clientId:null,content:text("Run the whole suite once more.")},
    nativeCall("call-n3-test","trebell_terminal","run",{command:"npm test"},{exitCode:0,stdout:"14 passing\n",stderr:""}),
    {type:"agentMessage",id:"assistant-turn-n3-restart1",text:"The suite was running when Trebell restarted.",phase:null,memoryCitation:null,delivery:null,questions:null},
    reply("turn-n3","All 14 tests pass on the fixed range."),
  ];
  const n4=[
    {type:"userMessage",id:"user-turn-n4",clientId:null,content:text("Also add a test for range(0,0).")},
    nativeCall("call-n4-write","trebell_workspace","write_file",{path:"test/range.test.mjs",content:"import test from \"node:test\";\n"},null,{status:"inProgress"}),
    {type:"userMessage",id:"steer-steer-n4",clientId:null,content:text("Use node:test for it.")},
  ];
  return {
    id:NATIVE_THREAD_ID,runtime:"native",providerSessionId:"native_fixture-session",cwd,model:"gpt-6-luna",agent:null,
    name:"Fix the range bug",preview:"Where is range defined?",
    providerMeta:{
      runtimeInstanceId:"native-default",environmentId:null,permissionProfile:"auto",modelProvider:"openai",dynamicToolNamespaces:[],projectless:false,
      developerInstructions:"Use trebell_repo for deterministic symbol and structural repository lookups when that is faster than manual exploration.",threadSource:"trebell-code",
      nativeCompaction:{id:"native-compact-fixture",summary:"The person asked where range is defined: in src/range.mjs, on its first line, found with a symbol search.",throughTurnId:"turn-n1",retainedTurnIds:["turn-n2","turn-n3","turn-n4"],createdAt:at(400),model:"gpt-6-luna",provider:"openai",sourceMessageCount:3},
    },
    createdAt:at(0),updatedAt:at(900),status:{type:"idle"},archived:false,section:null,runtimeInstanceId:"native-default",
    turns:[
      {id:"turn-n1",status:"completed",startedAt:at(10),startedAtMs:atMs(10),model:"gpt-6-luna",permissionProfile:"auto",completedAt:at(30),durationMs:20_000,error:null,modelTurns:2,items:n1},
      {id:"turn-n2",status:"completed",startedAt:at(500),startedAtMs:atMs(500),model:"gpt-6-luna",permissionProfile:"auto",completedAt:at(560),durationMs:60_000,error:null,modelTurns:4,items:n2},
      {id:"turn-n3",status:"completed",startedAt:at(600),startedAtMs:atMs(600),model:"gpt-6-luna",permissionProfile:"auto",completedAt:at(700),durationMs:100_000,error:null,modelTurns:3,items:n3},
      {id:"turn-n4",status:"cancelled",startedAt:at(800),startedAtMs:atMs(800),model:"gpt-6-luna",permissionProfile:"auto",completedAt:at(840),durationMs:40_000,error:null,modelTurns:2,items:n4},
    ],
  };
}

// A relay harness (OpenCode): a turn that searched, edited and planned, its stretches of text merged into one reply with a blank line
// after each tool call; a failed turn; a compaction run as a turn; a turn that went on in a fresh session the thread's earlier messages
// were handed to (a handoff waits again for the next one); and a turn still running a command.
export function relayFixtureThread({cwd,startS}){
  const {at,atMs}=clock(startS);
  const c1=[
    {type:"userMessage",id:"user-turn-c1",clientId:null,content:text("Add a --verbose flag to the CLI.")},
    {type:"reasoning",id:"reasoning-c1-1",summary:[],content:["The flag belongs with the other options of the argument parser."]},
    {type:"commandExecution",id:"call-c1-find",command:"rg --files src/cli",cwd:"",processId:null,source:"agent",status:"completed",commandActions:[],aggregatedOutput:"src/cli/args.mjs\nsrc/cli/main.mjs\n",exitCode:0,durationMs:120,rawInput:{command:"rg --files src/cli"},locations:[]},
    {type:"fileChange",id:"call-c1-edit",changes:[{path:"src/cli/args.mjs",kind:{type:"update"},diff:"@@ -3 +3,2 @@\n   --help\n+  --verbose\n"}],status:"completed",rawInput:{file_path:"src/cli/args.mjs"},locations:[]},
    {type:"plan",id:"plan-c1",text:"1. Find the argument parser\n2. Add the flag\n3. Print each step when it is on"},
    reply("turn-c1","I'll look at the CLI's argument parser.\n\nThe parser is in src/cli/args.mjs; I'll add the flag there.\n\nAdded --verbose: the CLI now prints each step it runs."),
  ];
  const c2=[
    {type:"userMessage",id:"user-turn-c2",clientId:null,content:text("Look up the project's flag style in the docs.")},
    {type:"mcpToolCall",id:"call-c2-docs",server:"docs",tool:"lookup",arguments:{topic:"flags"},result:{error:"The docs server timed out."},status:"failed"},
    {type:"error",id:"error-turn-c2",message:"The docs server timed out."},
  ];
  const c3=[
    {type:"userMessage",id:"user-turn-c3",clientId:null,content:text("/compact")},
    {type:"contextCompaction",id:"compaction-turn-c3",status:"completed"},
  ];
  const c4=[
    {type:"userMessage",id:"user-turn-c4",clientId:null,content:text("Now document the flag in the README.")},
    {type:"sessionHandoff",id:"session-handoff-turn-c4",status:"completed",title:"OpenCode no longer had this conversation, so it continues in a new session with the earlier messages.",runtime:"opencode",harness:"OpenCode",previousSessionId:"ses_lost",sessionId:"ses_fixture",reason:"Session not found",handedOver:{included:9,omitted:0}},
    {type:"fileChange",id:"call-c4-readme",changes:[{path:"README.md",kind:{type:"update"},diff:"@@ -12 +12,2 @@\n ## Options\n+- --verbose: print each step\n"}],status:"completed",rawInput:{file_path:"README.md"},locations:[]},
    reply("turn-c4","I'll add a line under Options.\n\nThe README now lists --verbose under Options."),
  ];
  const c5=[
    {type:"userMessage",id:"user-turn-c5",clientId:null,content:text("Run the CLI tests.")},
    {type:"commandExecution",id:"call-c5-test",command:"npm test -- cli",cwd:"",processId:null,source:"agent",status:"inProgress",commandActions:[],aggregatedOutput:"",exitCode:null,durationMs:null,rawInput:{command:"npm test -- cli"},locations:[]},
  ];
  return {
    id:RELAY_THREAD_ID,runtime:"opencode",providerSessionId:"ses_fixture",cwd,model:"opencode/big-pickle",agent:null,
    name:"Add a verbose flag",preview:"Add a --verbose flag to the CLI.",
    providerMeta:{runtimeInstanceId:"opencode-default",environmentId:null,permissionProfile:"supervised",historyHandoff:{status:"pending",runtime:"opencode",previousSessionId:"ses_fixture",sessionId:null,reason:"Session not found",at:atMs(890)}},
    createdAt:at(0),updatedAt:at(900),status:{type:"active",activeFlags:[]},archived:false,section:null,runtimeInstanceId:"opencode-default",
    turns:[
      {id:"turn-c1",status:"completed",startedAt:at(10),startedAtMs:atMs(10),permissionProfile:"supervised",completedAt:at(90),durationMs:80_000,error:null,items:c1,providerMessageId:"msg_c1"},
      {id:"turn-c2",status:"failed",startedAt:at(100),startedAtMs:atMs(100),permissionProfile:"supervised",completedAt:at(130),durationMs:30_000,error:{message:"OpenCode stopped: the provider refused the request."},items:c2},
      {id:"turn-c3",status:"completed",startedAt:at(200),startedAtMs:atMs(200),completedAt:at(210),durationMs:10_000,error:null,items:c3},
      {id:"turn-c4",status:"completed",startedAt:at(300),startedAtMs:atMs(300),permissionProfile:"supervised",completedAt:at(360),durationMs:60_000,error:null,items:c4,providerMessageId:"msg_c4"},
      {id:"turn-c5",status:"inProgress",startedAt:at(850),startedAtMs:atMs(850),permissionProfile:"supervised",completedAt:null,durationMs:null,error:null,items:c5},
    ],
  };
}

// A Claude Code session as its SDK gives it to the history import (importClaudeHistory's getSessionMessages): requests and replies, a
// tool call (no text, so not imported), and a compaction in the middle of a turn, whose replies after it open a turn of their own.
export const IMPORTED_CLAUDE_MESSAGES=Object.freeze([
  {type:"user",uuid:"u-1",message:{role:"user",content:"Explain the retry loop in src/net/retry.mjs."}},
  {type:"assistant",uuid:"a-1",message:{role:"assistant",content:[{type:"text",text:"It retries three times, doubling the delay each time."}]}},
  {type:"assistant",uuid:"a-1-tool",message:{role:"assistant",content:[{type:"tool_use",id:"toolu_read",name:"Read",input:{file_path:"src/net/retry.mjs"}}]}},
  {type:"user",uuid:"c-1",is_meta:true,isCompactSummary:true,message:{role:"user",content:"Summary: the person asked how the retry loop works."}},
  {type:"assistant",uuid:"a-2",message:{role:"assistant",content:[{type:"text",text:"Continuing after the compaction: the delay stops growing at 8 seconds."}]}},
  {type:"user",uuid:"u-2",message:{role:"user",content:[{type:"text",text:"Make the cap configurable."}]}},
  {type:"assistant",uuid:"a-3",message:{role:"assistant",content:[{type:"text",text:"Added a maxDelayMs option, 8000 by default."}]}},
]);
export function importedClaudeCandidate({cwd}){
  const {atMs}=clock();
  return {id:"claude:fixture-session",source:"claude",providerSessionId:"claude-fixture-session",cwd,title:"The retry loop",preview:"Explain the retry loop in src/net/retry.mjs.",model:"claude-sonnet-4-6",createdAt:atMs(0),updatedAt:atMs(300)};
}

// The model's text in the fixture threads as stored segments (WIRE-SEGMENT-01 to WIRE-SEGMENT-03), each placed after the item it
// followed: commentary before a tool call, the final text before the reply the turn stores, and text the person saw and that was then
// replaced, for each reason. A relay harness's stretches name where they start in the turn's merged reply; Native's final segment names
// the reply at offset 0, and one keeps the white space the stored reply trims. Words of some (then the tests, suite under, with tap,
// before I edit) are in no message or reply.
function replyOffset(thread,turnId,text){
  const reply=thread.turns.find(turn=>turn.id===turnId).items.find(item=>item.id===`assistant-${turnId}`),offset=reply.text.indexOf(text);
  assert.ok(offset>=0,`the reply of ${turnId} holds "${text}"`);
  return {itemId:reply.id,offset};
}
function nativeTextSegments(thread){
  const segment=(turnId,number,phase,value,marks={})=>storedTextSegment({turnId,number,phase,text:value,...marks});
  return [
    // The call's answer, which the loop then replaced with a reply of its own, which follows as a final segment.
    {after:"call-n1-search",segment:segment("turn-n1",1,"final","range lives in src/range.mjs.",{superseded:{reason:"replaced"}})},
    {after:"call-n1-search",segment:segment("turn-n1",2,"final","range is defined in src/range.mjs, on its first line.",{reply:replyOffset(thread,"turn-n1","range is defined")})},
    {after:"reasoning-n2-1",segment:segment("turn-n2",1,"commentary","I will read src/range.mjs first, then the tests.")},
    {after:"call-n2-read",segment:segment("turn-n2",2,"commentary","The loop stops before end, so I will make the end inclusive and run the tests.")},
    // A text-only answer the loop did not take: it went on to start the watcher.
    {after:"call-n2-test",segment:segment("turn-n2",3,"final","Done: the fix is in.",{superseded:{reason:"rejected"}})},
    {after:"call-n2-watch",segment:segment("turn-n2",4,"final","The loop in src/range.mjs now includes end, so range(1,3) returns [1, 2, 3], and the 14 tests pass.\n  ",{reply:replyOffset(thread,"turn-n2","The loop")})},
    // The call streaming when Trebell restarted, sent again after the restart.
    {after:"user-turn-n3",segment:segment("turn-n3",1,"commentary","Running the suite under",{superseded:{reason:"restart"}})},
    {after:"user-turn-n3",segment:segment("turn-n3",2,"commentary","I will run the whole suite with npm test.")},
    {after:"assistant-turn-n3-restart1",segment:segment("turn-n3",3,"final","All 14 tests pass on the fixed range.",{reply:replyOffset(thread,"turn-n3","All 14")})},
    {after:"user-turn-n4",segment:segment("turn-n4",1,"commentary","I will add the test to test/range.test.mjs.")},
    // The call the person's steer started again, and the stretch the Stop ended, which is the turn's last item.
    {after:"steer-steer-n4",segment:segment("turn-n4",2,"commentary","Writing the test with tap",{superseded:{reason:"steer"}})},
    {after:"steer-steer-n4",segment:segment("turn-n4",3,"commentary","I will write it with node:test instead.")},
  ];
}
function relayTextSegments(thread){
  const segment=(turnId,number,phase,value,marks={})=>storedTextSegment({turnId,number,phase,text:value,...marks});
  return [
    {after:"reasoning-c1-1",segment:segment("turn-c1",1,"commentary","I'll look at the CLI's argument parser.",{reply:replyOffset(thread,"turn-c1","I'll look")})},
    {after:"call-c1-find",segment:segment("turn-c1",2,"commentary","The parser is in src/cli/args.mjs; I'll add the flag there.",{reply:replyOffset(thread,"turn-c1","The parser")})},
    {after:"plan-c1",segment:segment("turn-c1",3,"final","Added --verbose: the CLI now prints each step it runs.",{reply:replyOffset(thread,"turn-c1","Added --verbose")})},
    // A failed turn stores no reply, so its stretch names none.
    {after:"user-turn-c2",segment:segment("turn-c2",1,"commentary","I'll check the docs for the project's flag style before I edit.")},
    {after:"session-handoff-turn-c4",segment:segment("turn-c4",1,"commentary","I'll add a line under Options.",{reply:replyOffset(thread,"turn-c4","I'll add")})},
    {after:"call-c4-readme",segment:segment("turn-c4",2,"final","The README now lists --verbose under Options.",{reply:replyOffset(thread,"turn-c4","The README")})},
    // The running turn's reply is not stored yet.
    {after:"user-turn-c5",segment:segment("turn-c5",1,"commentary","I'll run the CLI tests on their own first.")},
  ];
}
// thread with segments placed in its turns, each after the item it names and after the segments placed there before it.
function withTextSegments(thread,placements){
  const turns=thread.turns.map(turn=>({...turn,items:[...turn.items]}));
  for(const {after,segment} of placements){
    const turn=turns.find(entry=>entry.items.some(item=>item.id===after));assert.ok(turn,`a turn holds ${after}`);
    let at=turn.items.findIndex(item=>item.id===after)+1;
    while(turn.items[at]?.type==="textSegment")at++;
    turn.items.splice(at,0,segment);
  }
  return {...thread,turns};
}
export const nativeFixtureThreadWithSegments=options=>{const thread=nativeFixtureThread(options);return withTextSegments(thread,nativeTextSegments(thread))};
export const relayFixtureThreadWithSegments=options=>{const thread=relayFixtureThread(options);return withTextSegments(thread,relayTextSegments(thread))};
export const NATIVE_SEGMENT_COUNT=12,RELAY_SEGMENT_COUNT=7;

// Writes threads into the store of env's home (TREBELL_HOME) as given, ids and all, through the store's own sqlite layer; an
// AgentThreadStore opened on that home afterwards reads them as it reads threads the relay stored.
export function seedThreads(env,threads){
  const storage=new SqliteAgentThreadStore(env);
  try{for(const thread of threads)storage.putThread(thread,{replaceTurns:true})}finally{storage.close()}
}

// Compares value with its golden (tests/goldens/stored-readers/<name>.json) byte for byte, after a comparison of their values that shows
// where they differ. With UPDATE_GOLDENS=1 the value becomes the golden instead: run it so only on code whose readers are meant to
// change, and read the goldens' diff before committing it.
export async function assertMatchesStoredGolden(name,value){
  const text=JSON.stringify(value,null,2)+"\n",file=new URL(name+".json",STORED_GOLDENS_URL);
  if(process.env.UPDATE_GOLDENS==="1"){await mkdir(STORED_GOLDENS_URL,{recursive:true});await writeFile(file,text,"utf8");return}
  const golden=await readFile(file,"utf8");
  assert.deepEqual(JSON.parse(text),JSON.parse(golden),`what the readers give differs from tests/goldens/stored-readers/${name}.json`);
  assert.equal(text,golden,`tests/goldens/stored-readers/${name}.json differs from the readers' output in its bytes`);
}
