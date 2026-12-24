import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import * as wire from "../src/ui-protocol/index.mjs";

// The new UI's wire contract (src/ui-protocol/, docs/ui-spec/15-wire.md): the schemas check every example the spec gives, and refuse
// frames that break its rules. The examples are read from the spec itself, so an example added or changed there is checked here too.

const SPEC=new URL("../docs/ui-spec/15-wire.md",import.meta.url);

// Every line of every fenced block in the spec, with the WIRE item it is under: a socket message (→ from the window, ← from the server),
// an HTTP request's body or answer, or a value in the browser's storage.
async function specExamples(){
  const lines=(await readFile(SPEC,"utf8")).split(/\r?\n/),examples=[];
  let item=null,fenced=false;
  for(const [index,raw] of lines.entries()){
    const heading=/^### (WIRE-[A-Z]+-\d+)/.exec(raw);if(heading)item=heading[1];
    const line=raw.trim();
    if(line.startsWith("```")){fenced=!fenced;continue}
    if(!fenced||!line)continue;
    const at=`15-wire.md:${index+1} (${item})`;
    let match;
    if((match=/^(→|←) (\{.*\})$/.exec(line)))examples.push({at,kind:"socket",from:match[1]==="→"?"window":"server",message:JSON.parse(match[2])});
    else if((match=/^(→|←) (GET|POST) (\/api\/[\w/-]+) (\{.*\})$/.exec(line)))examples.push({at,kind:"http",route:`${match[2]} ${match[3]}`,body:JSON.parse(match[4])});
    else if((match=/^trebell-next:(\w+) = (\{.*\})$/.exec(line)))examples.push({at,kind:"storage",key:match[1],value:JSON.parse(match[2])});
    else examples.push({at,kind:"unread",line});
  }
  return examples;
}

// The method each request id names, across the spec: an answer is checked by the method of the request it answers, which may be in
// another example of the same item (an older server's answer to the hello) or another item (a turns page's answer). An id that named
// two methods would make that ambiguous, so the test requires each to name one.
function methodsById(examples){
  const methods=new Map();
  for(const {message} of examples.filter(example=>example.kind==="socket"))if(typeof message.method==="string"&&Object.hasOwn(message,"id")){
    const known=methods.get(message.id);
    assert.ok(known===undefined||known===message.method,`request id ${message.id} names ${known} and ${message.method}`);
    methods.set(message.id,message.method);
  }
  return methods;
}

const HTTP={"POST /api/settings":wire.settingsPatch,"POST /api/shortcuts":wire.shortcutPatch,"GET /api/bootstrap":wire.bootstrapResult};

test("every example in 15-wire.md matches the wire contract, and every method in them is one the contract names",async()=>{
  const examples=await specExamples(),methods=methodsById(examples),failures=[];
  assert.deepEqual(examples.filter(example=>example.kind==="unread").map(example=>`${example.at}: ${example.line}`),[],"every line of the spec's examples is read");
  for(const example of examples){
    if(example.kind==="http"){
      const schema=HTTP[example.route];
      if(!schema){failures.push(`${example.at}: no schema for ${example.route}`);continue}
      const checked=schema.safeParse(example.body);if(!checked.success)failures.push(`${example.at}: ${checked.error.message}`);
      continue;
    }
    if(example.kind==="storage"){
      const schema=wire.nextStorageValues[example.key];
      if(!schema){failures.push(`${example.at}: no schema for the storage key trebell-next:${example.key}`);continue}
      const checked=schema.safeParse(example.value);if(!checked.success)failures.push(`${example.at}: ${checked.error.message}`);
      continue;
    }
    const {message,from}=example,isRequest=typeof message.method==="string"&&Object.hasOwn(message,"id");
    const method=typeof message.method==="string"?message.method:methods.get(message.id);
    if(!method){failures.push(`${example.at}: an answer to id ${message.id}, whose request no example shows`);continue}
    const table=typeof message.method!=="string"?(from==="server"?wire.WINDOW_REQUESTS:wire.SERVER_REQUESTS)
      :isRequest?(from==="server"?wire.SERVER_REQUESTS:wire.WINDOW_REQUESTS):(from==="server"?wire.SERVER_NOTIFICATIONS:wire.WINDOW_NOTIFICATIONS);
    if(!Object.hasOwn(table,method))failures.push(`${example.at}: the contract does not name ${method} ${typeof message.method!=="string"?"(answer)":isRequest?"(request)":"(notification)"}`);
    for(const issue of wire.frameIssues(message,{from,method}))failures.push(`${example.at} ${method}: ${issue}`);
  }
  assert.deepEqual(failures,[]);
  // The spec's examples as read today: a change that stops the reader from finding them fails here rather than checking nothing.
  const socket=examples.filter(example=>example.kind==="socket");
  assert.ok(socket.length>=90,`the socket messages of the examples are read: ${socket.length}`);
  assert.equal(examples.filter(example=>example.kind==="http").length,4);
  assert.equal(examples.filter(example=>example.kind==="storage").length,2);
  const items=new Set(examples.map(example=>/\((WIRE-[A-Z]+-\d+)\)$/.exec(example.at)?.[1]));
  for(const item of ["WIRE-SOCKET-01","WIRE-HELLO-01","WIRE-SHAPE-01","WIRE-SEGMENT-02","WIRE-STREAM-01","WIRE-RESYNC-01","WIRE-READ-01","WIRE-RESUME-01","WIRE-RESYNC-02","WIRE-PHASE-02","WIRE-SUBMIT-02","WIRE-REQUEST-01","WIRE-FEED-02","WIRE-COEXIST-04"])assert.ok(items.has(item),`${item}'s examples are read`);
});

test("every schema a test hook of 15-wire.md names is one the contract exports",async()=>{
  const spec=await readFile(SPEC,"utf8"),named=new Set();
  for(const line of spec.split(/\r?\n/).filter(line=>/^- \*\*Test hooks:\*\*/.test(line))){
    const schemas=/schemas? ((?:`\w+`(?:,? (?:and )?)?)+)/.exec(line)?.[1];
    for(const name of schemas?.match(/`(\w+)`/g)??[])named.add(name.slice(1,-1));
  }
  assert.ok(named.size>=35,`the test hooks name the schemas: ${[...named].join(", ")}`);
  assert.deepEqual([...named].filter(name=>!(wire[name]&&typeof wire[name].safeParse==="function")),[],"named in a test hook but not exported");
});

const segment=(fields={})=>({type:"textSegment",id:"segment-tu-8-1",phase:null,text:"",reply:null,superseded:null,...fields});
const frame=(method,params)=>({method,params});
const issues=(message,from="server",method=null)=>wire.frameIssues(message,{from,method});

test("the contract refuses frames that break the spec's rules",()=>{
  const turn={threadId:"th-41",turnId:"tu-8"};
  // Text carries its item and offset (WIRE-STREAM-01): a delta without them is today's classic frame, which a timeline window never gets.
  assert.deepEqual(issues(frame("item/agentMessage/delta",{...turn,itemId:"segment-tu-8-1",offset:0,delta:"I'll"})),[]);
  assert.ok(issues(frame("item/agentMessage/delta",{...turn,delta:"I'll"})).some(line=>/^params\.itemId/.test(line)));
  assert.ok(issues(frame("item/agentMessage/delta",{...turn,itemId:"segment-tu-8-1",offset:-1,delta:"x"})).some(line=>/^params\.offset/.test(line)));
  assert.ok(issues(frame("item/reasoning/textDelta",{...turn,itemId:"reasoning-5f1c",offset:0,delta:"x"})).some(line=>/^params\.contentIndex/.test(line)));
  // A segment starts with no text and no phase, and completes with its phase set (WIRE-SEGMENT-01).
  assert.deepEqual(issues(frame("item/started",{...turn,item:segment(),startedAtMs:1})),[]);
  assert.ok(issues(frame("item/started",{...turn,item:segment({text:"I'll"}),startedAtMs:1})).length>0);
  assert.ok(issues(frame("item/completed",{...turn,item:segment({text:"I'll read it."}),completedAtMs:2})).some(line=>/phase/.test(line)));
  assert.deepEqual(issues(frame("item/completed",{...turn,item:segment({text:"I'll read it.",phase:"commentary"}),completedAtMs:2})),[]);
  // A superseded segment's text is no part of the reply (WIRE-SEGMENT-02).
  const replaced=segment({text:"The offsets",phase:"final",superseded:{reason:"replaced"},reply:{itemId:"assistant-tu-8",offset:0}});
  assert.ok(issues(frame("item/completed",{...turn,item:replaced,completedAtMs:3})).some(line=>/reply/.test(line)));
  assert.ok(issues(frame("item/completed",{...turn,item:{...replaced,reply:null,superseded:{reason:"timeout"}},completedAtMs:3})).some(line=>/superseded\.reason/.test(line)));
  // A kind the window does not know is an item (WIRE-SHAPE-02); a known kind is held to its own schema and never passes as unknown.
  assert.deepEqual(issues(frame("item/started",{...turn,item:{type:"futureKind",id:"f-1",anything:[1,2]},startedAtMs:1})),[]);
  assert.ok(issues(frame("item/started",{...turn,item:{type:"commandExecution",id:"call_b7"},startedAtMs:1})).some(line=>/command|status/.test(line)));
  assert.ok(issues(frame("item/started",{...turn,item:{type:"futureKind"},startedAtMs:1})).length>0,"every item has an id");
  // The relay's own tool statuses pass; one neither the spec nor the relay sets does not.
  const call=status=>frame("item/tool/progress",{...turn,item:{type:"dynamicToolCall",id:"call_a1",namespace:"trebell_repo",tool:"read_source",status}});
  for(const status of [...wire.TOOL_STATUSES,"pending","stopped"])assert.deepEqual(issues(call(status)),[],status);
  assert.ok(issues(call("exploded")).some(line=>/params\.item/.test(line)));
  // Fields the new UI does not read are let through: the relay stores more than any row shows.
  assert.deepEqual(issues(frame("item/completed",{...turn,item:{type:"commandExecution",id:"call_b7",command:"npm test",status:"completed",aggregatedOutput:"ok",exitCode:0,processId:null,source:"agent",commandActions:[]},completedAtMs:4})),[]);
  // The hello's answer holds only version 1's features; its errors are the older and the newer server's.
  assert.ok(issues({id:2,result:{protocol:1,features:["timeline","telepathy"],server:{version:"2.1.6"},serverNowMs:1}},"server","trebell/hello").length>0);
  assert.ok(issues({id:2,error:{code:-32602,message:"No.",data:{}}},"server","trebell/hello").some(line=>/protocols/.test(line)));
  // An item read the server cannot answer says no-item; a refusal names a refusal code.
  assert.ok(issues({id:31,error:{code:-32602,message:"No item.",data:{reason:"no-thread"}}},"server","trebell/item/read").length>0);
  const draft={text:"Add a test",attachments:[],contextChips:[]};
  assert.deepEqual(issues(frame("trebell/submission/failed",{submissionId:"sub-1",threadId:null,reason:"refused",error:{code:"turn-running",message:"A turn runs."},draft})),[]);
  assert.ok(issues(frame("trebell/submission/failed",{submissionId:"sub-1",threadId:null,reason:"refused",error:{code:"nope",message:"No."},draft})).length>0);
  // A message is a request, a notification or an answer, and nothing else.
  assert.ok(issues({id:5}).length>0,"an answer has a result or an error");
  assert.ok(issues({id:5,result:{},error:{code:1,message:"x"}}).length>0,"not both");
  assert.ok(issues([]).length>0);
  assert.deepEqual(issues(frame("thread/tools/updated",{threadId:"th-41"})),[],"a classic frame the contract does not name is only checked as a message");
  assert.deepEqual(issues(frame("thread/compacted",{threadId:"th-41"})),[]);assert.ok(issues(frame("thread/compacted",{threadId:"th-41",compaction:{id:"c-1",context:{before:0}}})).length>0,"a context that held nothing is no reading");
});

test("CONV-MSG-01: item/notSent names the thread, turn and item and carries the server's sentence",()=>{
  const params={threadId:"th-41",turnId:"tu-8",itemId:"steer-4e1a",notSent:"Not sent: Claude Code had not taken this message in when the turn was stopped."};
  assert.ok(Object.hasOwn(wire.SERVER_NOTIFICATIONS,"item/notSent"));
  assert.deepEqual(issues(frame("item/notSent",params)),[]);
  for(const field of Object.keys(params)){
    for(const value of [undefined,"",true]){
      const errors=issues(frame("item/notSent",{...params,[field]:value}));
      assert.ok(errors.some(line=>line.startsWith(`params.${field}:`)),`${field} must be a nonempty string`);
    }
  }
});

test("a person's message that a stopped turn never took in carries the server's sentence as its notSent, which the contract reads as text",()=>{
  // The relay stores and sends the sentence itself (markNotTaken in src/agent-relay.mjs), so the development check reads it as it comes.
  const notSent="Not sent: Claude Code had not taken this message in when the turn was stopped.";
  const steered={type:"userMessage",id:"steer-4e1a",clientId:null,content:[{type:"text",text:"Also run the tests"}],notSent};
  assert.deepEqual(issues(frame("item/completed",{threadId:"th-41",turnId:"tu-8",item:steered,completedAtMs:5})),[]);
  const page={data:[{id:"tu-8",status:"cancelled",items:[{type:"userMessage",id:"user-tu-8",clientId:"c-20",content:[{type:"text",text:"Add a test for the offsets"}]},steered]}],nextCursor:null};
  assert.deepEqual(issues({id:13,result:page},"server","thread/turns/list"),[]);
  assert.ok(issues(frame("item/completed",{threadId:"th-41",turnId:"tu-8",item:{...steered,notSent:true},completedAtMs:5})).some(line=>/notSent/.test(line)),"a flag is not the server's sentence");
});

test("WIRE-COEXIST-02: a Thinking or Speed request carries exactly one map in the classic shape, including on reset",()=>{
  for(const [name,entries] of [
    ["modelReasoningEfforts",{"native:openai:gpt-6-luna":"high","opencode::demo":"Variant-A"}],
    ["modelServiceTiers",{"native:openai:gpt-6-luna":"fast","codex:openai:other":"priority"}],
  ]){
    for(const saved of [entries,{}])assert.deepEqual(wire.settingsPatch.parse({[name]:saved}),{[name]:saved});
    for(const saved of [null,[],"fast",{"":"high"},{"native::model":[]},{"native::model":""}]){
      assert.equal(wire.settingsPatch.safeParse({[name]:saved}).success,false);
    }
    assert.equal(wire.settingsPatch.safeParse({[name]:entries,defaultPermissionMode:"full"}).success,false);
  }
  assert.equal(wire.settingsPatch.safeParse({modelReasoningEfforts:{},modelServiceTiers:{}}).success,false);
  assert.equal(wire.settingsPatch.safeParse({agentRuntime:"native"}).success,false);
});
