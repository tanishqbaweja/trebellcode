import test from "node:test";
import assert from "node:assert/strict";
import { agentToolLifecycle } from "../src/agent-relay.mjs";
import { createServer } from "node:http";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { OPENCODE_RETRY_LIMITS, OPENCODE_UNSUPPORTED_SERVER, OpenCodeAgentSession, connectedOpenCodeModels, discoverOpenCodeModelCatalog, openCodeLongRequestFetch, openCodeMessageId, openCodeMessageTime, openCodeModelPreferences, openCodeSessionRules, openCodeRetryStop, openCodeStateDirectory, readOpenCodeRecentModels, remapOpenCodeTurns, startOpenCodeServer } from "../src/opencode-agent-session.mjs";
import { NATIVE_PROMPT_PROVENANCE } from "../src/native-request-metrics.mjs";
import { HarnessSessionLostError } from "../src/harness-session-lost.mjs";
import { activityItemStatus } from "../ui/src/activity-details.js";

const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function eventually(check,{timeoutMs=5000,message="condition was not met in time"}={}){
  const startedAt=Date.now();
  for(;;){let value=null;try{value=await check()}catch{}if(value)return value;if(Date.now()-startedAt>timeoutMs)throw new Error(message);await delay(20)}
}

// The catalog of the machine where the bug was found: three connected providers, the first of which has no credits left.
const PROVIDERS=Object.freeze({
  connected:["huggingface","nvidia","opencode"],
  default:{anthropic:"claude-x",huggingface:"zai-org/GLM-5.3-Flash",nvidia:"z-ai/glm-5.3-flash",opencode:"big-pickle"},
  all:[
    {id:"anthropic",models:{"claude-x":{id:"claude-x"}}},
    {id:"huggingface",models:{glm:{id:"zai-org/GLM-5.3-Flash",limit:{context:131072}}}},
    {id:"nvidia",models:{glm:{id:"z-ai/glm-5.3-flash"}}},
    {id:"opencode",models:{pickle:{id:"big-pickle"},muse:{id:"muse-spark-1.3-contributor-free"}}},
  ],
});
const PROVIDER_DEFAULT="huggingface/zai-org/GLM-5.3-Flash",RECENT_MODEL="opencode/muse-spark-1.3-contributor-free";
const modelState=recent=>JSON.stringify({recent,favorite:[],variant:{}});

test("OpenCode's default model follows OpenCode's own order: configured, then recently used, then a provider default",()=>{
  assert.equal(connectedOpenCodeModels(PROVIDERS).preferred,PROVIDER_DEFAULT,"without preferences a connected provider's default is used");
  assert.equal(connectedOpenCodeModels(PROVIDERS,{recent:[RECENT_MODEL]}).preferred,RECENT_MODEL);
  assert.equal(connectedOpenCodeModels(PROVIDERS,{configured:"nvidia/z-ai/glm-5.3-flash",recent:[RECENT_MODEL]}).preferred,"nvidia/z-ai/glm-5.3-flash");
  // A configured or recent model whose provider is not connected, or that no longer exists, is skipped as in OpenCode's own picker.
  assert.equal(connectedOpenCodeModels(PROVIDERS,{configured:"anthropic/claude-x",recent:["openai/gpt-gone",RECENT_MODEL]}).preferred,RECENT_MODEL);
  assert.equal(connectedOpenCodeModels(PROVIDERS,{configured:"anthropic/claude-x",recent:["opencode/retired"]}).preferred,PROVIDER_DEFAULT);
});

test("OpenCode's recent models are read from its XDG state folder, whose rules are the same on every platform",async()=>{
  const windowsHome="C:\\Users\\dev",posixHome="/home/dev";
  assert.equal(openCodeStateDirectory({XDG_STATE_HOME:join("X","state"),USERPROFILE:windowsHome,HOME:posixHome},{platform:"win32"}),join("X","state","opencode"));
  assert.equal(openCodeStateDirectory({USERPROFILE:windowsHome,HOME:posixHome},{platform:"win32"}),join(windowsHome,".local","state","opencode"));
  assert.equal(openCodeStateDirectory({USERPROFILE:windowsHome,HOME:posixHome},{platform:"darwin"}),join(posixHome,".local","state","opencode"));
  const read=[];
  const recent=await readOpenCodeRecentModels({env:{XDG_STATE_HOME:"S"},platform:"linux",readText:async path=>{read.push(path);return modelState([
    {providerID:"opencode",modelID:"muse-spark-1.3-contributor-free"},{providerID:"",modelID:"x"},{providerID:"nvidia"},"not an entry",
    {providerID:"opencode",modelID:"muse-spark-1.3-contributor-free"},{providerID:"huggingface",modelID:"zai-org/GLM-5.3-Flash"},
  ])}});
  assert.deepEqual(read,[join("S","opencode","model.json")]);
  assert.deepEqual(recent,[RECENT_MODEL,PROVIDER_DEFAULT]);
  assert.deepEqual(await readOpenCodeRecentModels({env:{XDG_STATE_HOME:"S"},readText:async()=>{throw Object.assign(new Error("missing"),{code:"ENOENT"})}}),[]);
  assert.deepEqual(await readOpenCodeRecentModels({env:{XDG_STATE_HOME:"S"},readText:async()=>"{not json"}),[]);
});

test("OpenCode model preferences use the config API, and the state file only for a server Trebell started",async()=>{
  const directories=[],client={config:{get:async request=>{directories.push(request.query.directory);return {data:{model:" nvidia/z-ai/glm-5.3-flash "}}}}};
  let reads=0;const readText=async()=>{reads++;return modelState([{providerID:"opencode",modelID:"muse-spark-1.3-contributor-free"}])};
  assert.deepEqual(await openCodeModelPreferences({client,directory:"/repo",env:{XDG_STATE_HOME:"S"},readText}),{configured:"nvidia/z-ai/glm-5.3-flash",recent:[RECENT_MODEL]});
  assert.deepEqual(directories,["/repo"],"the configured model is the merged config of the session's directory");
  assert.deepEqual(await openCodeModelPreferences({client,directory:"/repo",env:{XDG_STATE_HOME:"S"},localState:false,readText}),{configured:"nvidia/z-ai/glm-5.3-flash",recent:[]});
  assert.equal(reads,1,"an external server's state is not read from this machine");
  const failing={config:{get:async()=>({error:{data:{message:"config unavailable"}}})}};
  assert.deepEqual(await openCodeModelPreferences({client:failing,directory:"/repo",env:{XDG_STATE_HOME:"S"},readText}),{configured:null,recent:[RECENT_MODEL]});
});

test("an OpenCode retry that is far away, or one of an endless series, ends the turn with the provider's reason",()=>{
  const now=1_000_000;
  assert.equal(openCodeRetryStop({type:"busy"},{now}),null);
  assert.equal(openCodeRetryStop({type:"retry",attempt:2,message:"Rate limited",next:now+8_000},{now}),null,"a retry that comes soon is waited for");
  assert.match(openCodeRetryStop({type:"retry",attempt:1,message:"Usage limit reached.",next:now+3*3_600_000},{now,model:"opencode/big-pickle"}),/^Usage limit reached\. OpenCode would retry opencode\/big-pickle only in about 3 hours, so Trebell stopped the turn\. Try again later or choose another model\.$/);
  assert.match(openCodeRetryStop({type:"retry",attempt:OPENCODE_RETRY_LIMITS.attempts+1,message:"Provider is overloaded",next:now+30_000},{now,model:"nvidia/z-ai/glm-5.3-flash"}),/^Provider is overloaded\. OpenCode kept retrying nvidia\/z-ai\/glm-5\.3-flash \(attempt 6\)/);
});

// OpenCode message IDs at a given millisecond (OpenCode orders messages by these IDs).
const messageAt=ms=>openCodeMessageId(BigInt(ms)*0x1000n);
// A stand-in for `opencode serve` (the OpenCode 1.x HTTP API Trebell's SDK session uses). routes["POST /path"] overrides a route.
// Sessions keep their messages and permission rules: a session update appends rules, and a fork copies the messages before its
// messageID under new IDs, as OpenCode 1.x does.
async function fakeOpenCode({providers=PROVIDERS,config={},routes={},messages=[],commands=[],agents=[],skills=[]}={}){
  const calls=[],streams=new Set(),sessions=new Map([["ses_fixture",{permission:null,messages:[...messages]}]]);let forks=0;
  const server=createServer(async(req,res)=>{
    const url=new URL(req.url,"http://127.0.0.1");let text="";for await(const chunk of req)text+=chunk;
    let body=null;try{body=text?JSON.parse(text):null}catch{body=text}
    const key=`${req.method} ${url.pathname}`,json=(status,value)=>{if(res.writableEnded)return;res.writeHead(status,{"content-type":"application/json"});res.end(JSON.stringify(value))};
    calls.push({key,body});
    if(routes[key])return routes[key]({req,res,body,json});
    if(key==="GET /event"){res.writeHead(200,{"content-type":"text/event-stream","cache-control":"no-cache"});res.write(`data: ${JSON.stringify({type:"server.connected",properties:{}})}\n\n`);streams.add(res);res.on("close",()=>streams.delete(res));return}
    if(key==="GET /provider")return json(200,providers);
    if(key==="GET /config")return json(200,config);
    if(key==="GET /command")return json(200,commands);
    if(key==="GET /agent")return json(200,agents);
    if(key==="GET /skill")return json(200,skills);
    if(key==="POST /session"){const permission=Array.isArray(body?.permission)?body.permission:null;sessions.get("ses_fixture").permission=permission;return json(200,{id:"ses_fixture",...(body?.title?{title:body.title}:{}),...(permission?{permission}:{})})}
    const match=/^\/session\/([^/]+)(\/[^/]+)?$/.exec(url.pathname),entry=match&&sessions.get(match[1]);
    if(entry){
      const id=match[1],rest=match[2]||"",info=()=>({id,...(entry.permission?{permission:entry.permission}:{})});
      if(req.method==="GET"&&!rest)return json(200,info());
      if(req.method==="PATCH"&&!rest){entry.permission=[...(entry.permission||[]),...(Array.isArray(body?.permission)?body.permission:[])];return json(200,info())}
      if(req.method==="GET"&&rest==="/message")return json(200,entry.messages.map(message=>({info:message,parts:[]})));
      if(req.method==="POST"&&rest==="/fork"){
        const kept=body?.messageID?entry.messages.filter(message=>message.id<body.messageID):entry.messages,forkId=`ses_fork${++forks}`;
        sessions.set(forkId,{permission:null,messages:kept.map((message,index)=>({...message,id:messageAt(Date.now()+forks*1000+index)}))});
        return json(200,{id:forkId});
      }
      if(req.method==="POST"&&rest==="/abort")return json(200,true);
      // OpenCode stores the user message under the ID the client sent and answers with the assistant message.
      if(req.method==="POST"&&rest==="/message")return json(200,{info:{id:"msg_a1",parentID:body?.messageID||"msg_u1",role:"assistant",tokens:{input:3,output:1}},parts:[{id:"prt_1",type:"text",text:"OK"}]});
      if(req.method==="POST"&&rest==="/command")return json(200,{info:{id:"msg_a1",parentID:body?.messageID||"msg_u1",role:"assistant",tokens:{}},parts:[{id:"prt_1",type:"text",text:"COMMAND_RAN"}]});
    }
    if(/^POST \/(?:permission|question)\//.test(key)||/^POST \/session\/[^/]+\/permissions\//.test(key))return json(200,true);
    json(404,{name:"NotFoundError",data:{message:`No fixture route for ${key}`}});
  });
  await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
  const emit=event=>{for(const res of streams)res.write(`data: ${JSON.stringify(event)}\n\n`)};
  return {url:`http://127.0.0.1:${server.address().port}`,calls,streams,emit,sessions,called:key=>calls.filter(call=>call.key===key),close:()=>{for(const res of streams)res.end();server.closeAllConnections?.();return new Promise(resolve=>server.close(resolve))}};
}
async function startedSession(fixture,options={}){
  const updates=[],session=new OpenCodeAgentSession({cwd:"/repo",serverUrl:fixture.url,onUpdate:params=>updates.push(params.update),...options});
  await session.start({model:options.model===undefined?PROVIDER_DEFAULT:options.model});
  await eventually(()=>fixture.streams.size>0,{message:"the session did not subscribe to OpenCode events"});
  return {session,updates};
}
// A message id OpenCode can order: "msg_", then 12 lowercase hex digits holding the send time (its milliseconds times 0x1000 plus a
// counter, kept to 48 bits), then 14 letters and digits, as OpenCode's own ids have (re-pinned 2026-11-01: it was 28, not OpenCode's).
function assertOpenCodeMessageId(id,sentFrom){
  assert.equal(typeof id,"string");assert.equal(id.slice(0,4),"msg_");assert.equal(id.length,4+12+14);assert.match(id.slice(16),/^[0-9A-Za-z]+$/);
  const time=openCodeMessageTime(id);assert.notEqual(time,null,"the 12 characters after msg_ are lowercase hex");
  let sentWithin=false;
  for(let millis=sentFrom;millis<=Date.now()&&!sentWithin;millis++){const step=time-BigInt.asUintN(48,BigInt(millis)*0x1000n);sentWithin=step>0n&&step<0x1000n}
  assert.ok(sentWithin,"the id carries a millisecond of its send");
  assert.ok([...id.slice(16)].every(character=>Number.isInteger(Number.parseInt(character,36))),"the rest is letters and digits");
}
const ABORTED_REPLY={info:{id:"msg_a1",parentID:"msg_u1",role:"assistant",error:{name:"MessageAbortedError",data:{message:"The operation was aborted."}}},parts:[]};

test("OpenCode turns carry a message ID Trebell names, so every turn has its rewind point even when OpenCode never answers",async()=>{
  let fail=false;
  const fixture=await fakeOpenCode({routes:{"POST /session/ses_fixture/message":({body,json})=>fail
    ?json(400,{name:"BadRequest",data:{message:"Session ses_fixture is busy"}})
    :json(200,{info:{id:"msg_a1",parentID:body.messageID,role:"assistant",tokens:{}},parts:[{id:"prt_1",type:"text",text:"OK"}]})}});
  const {session,updates}=await startedSession(fixture);
  try{
    const sentFrom=Date.now();
    const result=await session.prompt([{type:"text",text:"Reply with exactly OK"}],{messageId:"101b36f4-70d2-447a-b28f-b0dff2796f59"});
    const sent=fixture.called("POST /session/ses_fixture/message")[0].body;
    assertOpenCodeMessageId(sent.messageID,sentFrom);
    assert.deepEqual(sent.model,{providerID:"huggingface",modelID:"zai-org/GLM-5.3-Flash"});
    assert.deepEqual({stopReason:result.stopReason,providerMessageId:result.providerMessageId,assistantMessageId:result.assistantMessageId},{stopReason:"end_turn",providerMessageId:sent.messageID,assistantMessageId:"msg_a1"});
    assert.equal(updates.filter(update=>update.sessionUpdate==="agent_message_chunk").map(update=>update.content.text).join(""),"OK");
    // A message OpenCode stored with a later time (another client, or a server clock ahead of this one) moves the next ID past it.
    const ahead=messageAt(Date.now()+3_600_000);
    fixture.emit({type:"message.updated",properties:{sessionID:"ses_fixture",info:{id:ahead,sessionID:"ses_fixture",role:"assistant"}}});
    await delay(150);
    fail=true;
    await assert.rejects(()=>session.prompt([{type:"text",text:"again"}]),error=>{
      const failed=fixture.called("POST /session/ses_fixture/message")[1].body.messageID;
      assert.ok(failed>ahead,"a new message ID sorts after every message the session has");
      assert.equal(error.providerMessageId,failed,"a turn OpenCode refused still knows its rewind point");return true;
    });
  }finally{await session.close();await fixture.close()}
});

test("Edit from here rewinds an OpenCode thread into a fork before the turn and leaves the files alone",async()=>{
  const now=Date.now(),[u1,a1,u2,a2]=[0,1,2,3].map(index=>messageAt(now-60_000+index*1000));
  const fixture=await fakeOpenCode({messages:[{id:u1,role:"user"},{id:a1,role:"assistant"},{id:u2,role:"user"},{id:a2,role:"assistant"}]});
  const {session}=await startedSession(fixture,{permissionMode:"edits"});
  try{
    // A message ID OpenCode never handed out is refused before anything changes.
    await assert.rejects(()=>session.rewind("101b36f4-70d2-447a-b28f-b0dff2796f59"),{code:"OPENCODE_REWIND_TARGET_MISSING"});
    // The turn after the last stored message (OpenCode never stored its message) has nothing to drop: the session stays.
    assert.deepEqual(await session.rewind(messageAt(now)),{sessionId:"ses_fixture",messageIds:[],tailId:null});
    assert.equal(fixture.called("POST /session/ses_fixture/fork").length,0);
    const rewound=await session.rewind(u2);
    // OpenCode's revert would also undo the files the agent changed since that message.
    assert.equal(fixture.calls.some(call=>call.key.endsWith("/revert")),false);
    assert.deepEqual(fixture.called("POST /session/ses_fixture/fork").map(call=>call.body),[{messageID:u2}]);
    assert.equal(rewound.sessionId,"ses_fork1");assert.equal(session.sessionId,"ses_fork1");
    const copies=fixture.sessions.get("ses_fork1").messages.map(message=>message.id);
    assert.deepEqual(rewound.messageIds,[[u1,copies[0]],[a1,copies[1]]]);
    assert.ok(rewound.tailId>copies[1],"a turn OpenCode never stored moves past every copy");
    // A fork has no rules of its own: it gets the thread's mode before the thread continues in it.
    assert.deepEqual(fixture.called("PATCH /session/ses_fork1").map(call=>call.body.permission),[openCodeSessionRules("edits")]);
    await session.prompt([{type:"text",text:"Try another way"}]);
    assert.equal(fixture.called("POST /session/ses_fork1/message").length,1);assert.equal(fixture.called("POST /session/ses_fixture/message").length,0);
  }finally{await session.close();await fixture.close()}
});

test("a forked OpenCode thread's turns move to the fork's copies of their messages",async()=>{
  const now=Date.now(),[u1,a1,u2,a2]=[0,1,2,3].map(index=>messageAt(now-60_000+index*1000));
  const fixture=await fakeOpenCode({messages:[{id:u1,role:"user"},{id:a1,role:"assistant"},{id:u2,role:"user"},{id:a2,role:"assistant"}]});
  const {session}=await startedSession(fixture);
  let pending=null;
  try{
    const forked=await session.fork();
    assert.deepEqual(fixture.called("POST /session/ses_fixture/fork").map(call=>call.body),[{}]);
    assert.equal(forked.sessionId,"ses_fork1");assert.equal(session.sessionId,"ses_fixture","the source thread stays in its own session");
    const copies=fixture.sessions.get("ses_fork1").messages.map(message=>message.id);
    assert.deepEqual(forked.messageIds,[[u1,copies[0]],[a1,copies[1]],[u2,copies[2]],[a2,copies[3]]]);
    // A failed turn whose message OpenCode never stored rewinds to the next stored message's copy, or past every copy.
    const between=messageAt(now-60_000+1500),after=messageAt(now);
    const turns=remapOpenCodeTurns([
      {id:"t1",providerMessageId:u1,items:[{type:"agentMessage",providerMessageId:u1},{type:"note"}]},
      {id:"t-failed",providerMessageId:between},{id:"t2",providerMessageId:u2},{id:"t-last",providerMessageId:after},{id:"t-live"},
    ],forked);
    assert.deepEqual(turns.map(turn=>turn.providerMessageId),[copies[0],copies[2],copies[2],forked.tailId,undefined]);
    assert.deepEqual(turns[0].items,[{type:"agentMessage",providerMessageId:copies[0]},{type:"note"}]);
    // Forking or rewinding waits for the running turn.
    const routes=await fakeOpenCode({routes:{"POST /session/ses_fixture/message":({json})=>{pending=json}}});
    const busy=await startedSession(routes);
    try{
      const running=busy.session.prompt([{type:"text",text:"long"}]);
      await eventually(()=>pending);
      await assert.rejects(()=>busy.session.fork(),/Stop the running OpenCode turn before forking/);
      await assert.rejects(()=>busy.session.rewind(u1),/Stop the running OpenCode turn before rewinding/);
      pending(200,{info:{id:"msg_a1",parentID:"msg_u1",role:"assistant",tokens:{}},parts:[]});await running;
    }finally{await busy.session.close();await routes.close()}
  }finally{await session.close();await fixture.close()}
});

test("a new OpenCode session carries the mode's permission rules and no fixed title, and a mode change applies before the next turn",async()=>{
  const agents=[
    {name:"build",mode:"primary",permission:[{permission:"*",pattern:"*",action:"allow"},{permission:"external_directory",pattern:"/tmp/opencode/*",action:"allow"}]},
    {name:"plan",mode:"primary",permission:[]},{name:"explore",mode:"subagent",permission:[]},{name:"title",mode:"primary",hidden:true,permission:[]},
  ];
  const fixture=await fakeOpenCode({agents,routes:{"GET /session/ses_child":({json})=>json(200,{id:"ses_child",parentID:"ses_fixture",permission:[{permission:"todowrite",pattern:"*",action:"deny"}]})}});
  const {session,updates}=await startedSession(fixture,{permissionMode:"supervised",repositoryMcp:null});
  try{
    const created=fixture.called("POST /session")[0].body,rules=openCodeSessionRules("supervised",{trustedDirectories:["/tmp/opencode/*"]});
    assert.deepEqual(created,{permission:rules},"OpenCode names the session from its first prompt");
    // The composer's agent picker lists the primary agents only.
    assert.deepEqual(updates.find(update=>update.sessionUpdate==="session_info_update"&&update.agents).agents.map(agent=>agent.name),["build","plan"]);
    // The same mode again sends nothing; another mode is appended after the session's rules, where it decides.
    await session.setPermissionMode("supervised");
    assert.equal(fixture.called("PATCH /session/ses_fixture").length,0);
    await session.setPermissionMode("full");
    assert.deepEqual(fixture.called("PATCH /session/ses_fixture").map(call=>call.body.permission),[openCodeSessionRules("full")]);
    assert.deepEqual(fixture.sessions.get("ses_fixture").permission,[...rules,...openCodeSessionRules("full")]);
    // A subagent's session started with only the parent's denies and folder rules; it gets the whole policy, OpenCode's own rules last.
    fixture.emit({type:"message.updated",properties:{sessionID:"ses_fixture",info:{id:"msg_a9",sessionID:"ses_fixture",role:"assistant"}}});
    fixture.emit({type:"message.part.updated",properties:{sessionID:"ses_fixture",part:{id:"prt_task",messageID:"msg_a9",sessionID:"ses_fixture",type:"tool",tool:"task",callID:"call_task",state:{status:"running",input:{},metadata:{sessionId:"ses_child"}}}}});
    await eventually(()=>fixture.called("PATCH /session/ses_child").length,{message:"the subagent session did not get the thread's rules"});
    assert.deepEqual(fixture.called("PATCH /session/ses_child")[0].body.permission,[...openCodeSessionRules("full"),{permission:"todowrite",pattern:"*",action:"deny"}]);
  }finally{await session.close();await fixture.close()}
});

test("an access level the thread changes to after a subagent got its rules reaches the subagent's session too, OpenCode's own rules for it still last",async()=>{
  const own={permission:"todowrite",pattern:"*",action:"deny"};
  // OpenCode starts a subagent's session with the parent's deny and folder rules (Full access has only its folder rule), then the
  // agent's own.
  const started=[...openCodeSessionRules("full").filter(rule=>rule.action==="deny"||rule.permission==="external_directory"),own];
  const fixture=await fakeOpenCode({routes:{"GET /session/ses_child":({json})=>json(200,{id:"ses_child",parentID:"ses_fixture",permission:fixture.sessions.get("ses_child").permission})}});
  fixture.sessions.set("ses_child",{permission:[...started],messages:[]});
  const {session}=await startedSession(fixture,{permissionMode:"full"});
  // The last rule whose key and pattern match decides, as OpenCode reads them; a key nothing matches is allowed.
  const decide=key=>fixture.sessions.get("ses_child").permission.findLast(rule=>(rule.permission==="*"||rule.permission===key)&&rule.pattern==="*")?.action??"allow";
  try{
    fixture.emit({type:"message.updated",properties:{sessionID:"ses_fixture",info:{id:"msg_a9",sessionID:"ses_fixture",role:"assistant"}}});
    fixture.emit({type:"message.part.updated",properties:{sessionID:"ses_fixture",part:{id:"prt_task",messageID:"msg_a9",sessionID:"ses_fixture",type:"tool",tool:"task",callID:"call_task",state:{status:"running",input:{},metadata:{sessionId:"ses_child"}}}}});
    await eventually(()=>fixture.called("PATCH /session/ses_child").length===1,{message:"the subagent session did not get the thread's rules"});
    assert.equal(decide("bash"),"allow","in Full access the subagent runs commands unasked");
    await session.setPermissionMode("supervised");
    assert.deepEqual(fixture.called("PATCH /session/ses_child").map(call=>call.body.permission),[[...openCodeSessionRules("full"),own],[...openCodeSessionRules("supervised"),own]]);
    assert.deepEqual({bash:decide("bash"),edit:decide("edit"),todowrite:decide("todowrite")},{bash:"ask",edit:"ask",todowrite:"deny"},"the subagent asks as the thread does, and OpenCode's own rule for it still decides");
    // The same level again sends nothing more.
    await session.setPermissionMode("supervised");
    assert.equal(fixture.called("PATCH /session/ses_child").length,2);
  }finally{await session.close();await fixture.close()}
});

test("a session another OpenCode server reopens keeps its rules when OpenCode lists the same trusted folders in another order",async()=>{
  const folders=["/tmp/opencode/*","/home/dev/.claude/skills/a/*","/home/dev/.claude/skills/b/*"];
  const agentsWith=order=>[{name:"build",mode:"primary",permission:order.map(pattern=>({permission:"external_directory",pattern,action:"allow"}))}];
  const first=await fakeOpenCode({agents:agentsWith(folders)});
  const {session}=await startedSession(first,{permissionMode:"supervised"});
  const stored=first.sessions.get("ses_fixture").permission;
  await session.close();await first.close();
  const second=await fakeOpenCode({agents:agentsWith([...folders].reverse())});second.sessions.get("ses_fixture").permission=stored;
  const reopened=new OpenCodeAgentSession({cwd:"/repo",serverUrl:second.url,permissionMode:"supervised",onUpdate:()=>{}});
  try{
    await reopened.start({providerSessionId:"ses_fixture",model:PROVIDER_DEFAULT});
    assert.equal(reopened.sessionId,"ses_fixture");assert.equal(second.called("POST /session").length,0);
    assert.equal(second.called("PATCH /session/ses_fixture").length,0,"the same rules are not appended again");
  }finally{await reopened.close();await second.close()}
});

test("a message naming one of OpenCode's commands runs that command, with only the user's own text as its arguments",async()=>{
  const fixture=await fakeOpenCode({commands:[{name:"parityprobe",template:"Reply with exactly TEMPLATE_RAN_$ARGUMENTS"},{name:"init"}]});
  const {session,updates}=await startedSession(fixture);
  try{
    session.setReasoningEffort("high");
    const context=Object.defineProperty({type:"text",text:"<trebell_context>\nworking context\n</trebell_context>"},NATIVE_PROMPT_PROVENANCE,{value:{kind:"working_context"}});
    const image={type:"image",mimeType:"image/png",data:"aGk="};
    const result=await session.prompt([context,{type:"text",text:"/parityprobe zebra stripes"},image],{agent:"plan"});
    const sent=fixture.called("POST /session/ses_fixture/command")[0].body;
    assert.deepEqual({command:sent.command,arguments:sent.arguments,model:sent.model,agent:sent.agent,variant:sent.variant,parts:sent.parts},{command:"parityprobe",arguments:"zebra stripes",model:"huggingface/zai-org/GLM-5.3-Flash",agent:"plan",variant:undefined,parts:[{type:"file",mime:"image/png",url:"data:image/png;base64,aGk="}]});
    assert.match(sent.messageID,/^msg_/);assert.equal(result.providerMessageId,sent.messageID);
    assert.equal(fixture.called("POST /session/ses_fixture/message").length,0);
    assert.equal(updates.filter(update=>update.sessionUpdate==="agent_message_chunk").map(update=>update.content.text).join(""),"COMMAND_RAN");
    // A name OpenCode does not list, or a path, stays an ordinary message.
    await session.prompt([{type:"text",text:"/unknown thing"}]);await session.prompt([{type:"text",text:"/src/app.js is broken"}]);
    assert.deepEqual(fixture.called("POST /session/ses_fixture/message").map(call=>call.body.parts.map(part=>part.text)),[["/unknown thing"],["/src/app.js is broken"]]);
    assert.equal(fixture.called("POST /session/ses_fixture/command").length,1);
  }finally{await session.close();await fixture.close()}
});

// OpenCode's shell tool completes whatever its command exited with, and keeps the exit code in the call's metadata (exit).
test("an OpenCode command that exits non-zero reads as failed on its row, from the exit code OpenCode keeps for it",async()=>{
  const fixture=await fakeOpenCode();
  const {session,updates}=await startedSession(fixture);
  try{
    fixture.emit({type:"message.updated",properties:{sessionID:"ses_fixture",info:{id:"msg_sh",sessionID:"ses_fixture",role:"assistant"}}});
    const bash=(callID,command,state)=>fixture.emit({type:"message.part.updated",properties:{sessionID:"ses_fixture",part:{id:`prt_${callID}`,messageID:"msg_sh",sessionID:"ses_fixture",type:"tool",tool:"bash",callID,state:{input:{command},...state}}}});
    bash("call_fail","npm test",{status:"completed",output:"1 failing\n",title:"Runs the tests",metadata:{output:"1 failing\n",exit:1,description:"Runs the tests"}});
    bash("call_pass","npm run lint",{status:"completed",output:"",title:"Lints the sources",metadata:{output:"",exit:0,description:"Lints the sources"}});
    // A command cut off by its time limit has no exit code: its row reads as OpenCode reported it.
    bash("call_cut","sleep 900",{status:"completed",output:"(timed out)",title:"Waits",metadata:{output:"",exit:null,description:"Waits"}});
    await eventually(()=>["call_fail","call_pass","call_cut"].every(id=>updates.some(update=>update.toolCallId===id&&update.status==="completed")));
    const row=id=>agentToolLifecycle(updates.filter(update=>update.toolCallId===id).at(-1)).item;
    assert.deepEqual(["call_fail","call_pass","call_cut"].map(id=>[row(id).type,row(id).exitCode,activityItemStatus(row(id))]),[["commandExecution",1,"failed"],["commandExecution",0,"done"],["commandExecution",null,"done"]]);
  }finally{await session.close();await fixture.close()}
});

// A slash command runs as OpenCode's own command (session.command); one OpenCode answers as failed fails its turn, as a message does.
test("a slash command OpenCode reports as failed fails its turn, whether OpenCode refuses it or its run fails",async()=>{
  let refuse=true;
  const fixture=await fakeOpenCode({commands:[{name:"review"}],routes:{"POST /session/ses_fixture/command":({body,json})=>refuse
    ?json(400,{name:"BadRequestError",data:{message:"The review command needs a git repository"}})
    :json(200,{info:{id:"msg_a1",parentID:body.messageID,role:"assistant",error:{name:"APIError",data:{message:"Overloaded",statusCode:529,isRetryable:false}}},parts:[]})}});
  const {session}=await startedSession(fixture);
  try{
    await assert.rejects(session.prompt([{type:"text",text:"/review the diff"}]),{message:"OpenCode could not get a reply from huggingface/zai-org/GLM-5.3-Flash: The review command needs a git repository"});
    refuse=false;
    await assert.rejects(session.prompt([{type:"text",text:"/review the diff"}]),{message:"OpenCode could not get a reply from huggingface/zai-org/GLM-5.3-Flash: Overloaded"});
    assert.equal(fixture.called("POST /session/ses_fixture/command").length,2);
  }finally{await session.close();await fixture.close()}
});

// OpenCode 1.x reports a context that outgrew the model's window as a session error (ContextOverflowError), then compacts the session
// (session.compacted) and carries on with the turn.
test("a context overflow OpenCode compacted and carried on from leaves no error on its turn, and one it did not compact after still shows",async()=>{
  let answer=null;
  const fixture=await fakeOpenCode({routes:{"POST /session/ses_fixture/message":({body,json})=>{answer=()=>json(200,{info:{id:"msg_a1",parentID:body.messageID,role:"assistant",tokens:{}},parts:[{id:"prt_1",type:"text",text:"Done."}]})}}});
  const {session,updates}=await startedSession(fixture);
  const overflow={name:"ContextOverflowError",data:{message:"This model's maximum context length is 131070 tokens. However, your messages resulted in 140049 tokens."}};
  const errors=()=>updates.filter(update=>update.sessionUpdate==="runtime_error").map(update=>update.message);
  // A turn OpenCode answers once the given events have reached the session: OpenCode's events are handled in order, so the plan its
  // last one (a todo list) brings says the ones before it were handled.
  const turnThrough=async(text,events)=>{
    answer=null;const turn=session.prompt([{type:"text",text}]);
    await eventually(()=>answer,{message:"OpenCode never got the prompt"});
    const plans=updates.filter(update=>update.sessionUpdate==="plan").length;
    for(const event of [...events,{type:"todo.updated",properties:{sessionID:"ses_fixture",todos:[]}}])fixture.emit(event);
    await eventually(()=>updates.filter(update=>update.sessionUpdate==="plan").length>plans,{message:"the session did not handle OpenCode's events"});
    answer();return (await turn).stopReason;
  };
  const error=value=>({type:"session.error",properties:{sessionID:"ses_fixture",error:value}}),compacted={type:"session.compacted",properties:{sessionID:"ses_fixture"}};
  try{
    assert.equal(await turnThrough("Keep going",[error(overflow),compacted]),"end_turn");
    await delay(100);
    assert.deepEqual(errors(),[],"the turn OpenCode recovered keeps no error");
    // An overflow OpenCode did not compact after shows once its turn is done, as any session error of a turn that finished does.
    assert.equal(await turnThrough("Again",[error(overflow)]),"end_turn");
    await eventually(()=>errors().length===1);
    assert.deepEqual(errors(),[overflow.data.message]);
    // A compaction takes away only an overflow: another error of the turn stays.
    assert.equal(await turnThrough("Once more",[error({name:"APIError",data:{message:"Overloaded",statusCode:529,isRetryable:false}}),compacted]),"end_turn");
    await eventually(()=>errors().length===2);
    assert.deepEqual(errors(),[overflow.data.message,"Overloaded"]);
  }finally{await session.close();await fixture.close()}
});

test("an OpenCode session the server no longer has is a lost session, and any other failure to open it is OpenCode's own",async()=>{
  const fixture=await fakeOpenCode({routes:{"GET /session/ses_broken":({json})=>json(500,{name:"UnknownError",data:{message:"database is locked"}})}});
  try{
    const lost=new OpenCodeAgentSession({cwd:"/repo",serverUrl:fixture.url});
    await assert.rejects(lost.start({providerSessionId:"ses_gone",model:PROVIDER_DEFAULT}),error=>error instanceof HarnessSessionLostError&&error.sessionId==="ses_gone"&&/^OpenCode could not resume this conversation: /.test(error.message));
    await lost.close();
    const broken=new OpenCodeAgentSession({cwd:"/repo",serverUrl:fixture.url});
    await assert.rejects(broken.start({providerSessionId:"ses_broken",model:PROVIDER_DEFAULT}),error=>!(error instanceof HarnessSessionLostError)&&/database is locked/.test(error.message));
    await broken.close();
    assert.equal(fixture.called("POST /session").length,0,"the session never starts a new one of its own");
  }finally{await fixture.close()}
});

test("an OpenCode prompt is delivered once OpenCode records its user message, and a command, which leaves Trebell's context behind, never is",async()=>{
  let release;const held=new Promise(resolve=>{release=resolve});
  const fixture=await fakeOpenCode({commands:[{name:"review",description:"Review"}],routes:{"POST /session/ses_fixture/message":async({body,json})=>{
    fixture.emit({type:"message.updated",properties:{sessionID:"ses_fixture",info:{id:body.messageID,sessionID:"ses_fixture",role:"user"}}});
    await held;json(200,{info:{id:"msg_a1",parentID:body.messageID,role:"assistant",tokens:{}},parts:[{id:"prt_1",type:"text",text:"OK"}]});
  }}});
  const {session}=await startedSession(fixture);
  try{
    const told=[],context=Object.defineProperty({type:"text",text:"<trebell_context>\nhistory\n</trebell_context>"},NATIVE_PROMPT_PROVENANCE,{value:{kind:"working_context"}});
    const reply=session.prompt([context,{type:"text",text:"Which word?"}],{onDelivered:()=>told.push("prompt")});
    await eventually(()=>told.length===1,{message:"the recorded user message did not deliver the prompt"});
    release();
    assert.equal((await reply).stopReason,"end_turn");
    assert.deepEqual(told,["prompt"],"told once, before OpenCode answered");
    await session.prompt([context,{type:"text",text:"/review the diff"}],{onDelivered:()=>told.push("command")});
    assert.equal(fixture.called("POST /session/ses_fixture/command").length,1);
    assert.deepEqual(told,["prompt"],"a command is not a delivery");
  }finally{await session.close();await fixture.close()}
});

test("a reasoning level is sent as the model's OpenCode variant, only for a model that has it",async()=>{
  const providers={connected:["opencode"],default:{opencode:"muse"},all:[{id:"opencode",name:"OpenCode Zen",models:{
    muse:{id:"muse",name:"Muse Spark 1.3 Free",variants:{minimal:{},low:{},medium:{},high:{},off:{disabled:true}}},plain:{id:"plain",name:"Plain"},
  }}]};
  const fixture=await fakeOpenCode({providers});const {session}=await startedSession(fixture,{model:"opencode/muse"});
  try{
    assert.deepEqual(session.sessionSetup.models.availableModels,[{modelId:"opencode/muse",name:"Muse Spark 1.3 Free"},{modelId:"opencode/plain",name:"Plain"}]);
    session.setReasoningEffort("low");await session.prompt([{type:"text",text:"hi"}]);
    session.setReasoningEffort("off");await session.prompt([{type:"text",text:"hi"}]);
    await session.setModel("opencode/plain");session.setReasoningEffort("low");await session.prompt([{type:"text",text:"hi"}]);
    session.setReasoningEffort(null);await session.setModel("opencode/muse");await session.prompt([{type:"text",text:"hi"}]);
    assert.deepEqual(fixture.called("POST /session/ses_fixture/message").map(call=>call.body.variant),["low",undefined,undefined,undefined]);
  }finally{await session.close();await fixture.close()}
});

test("a model OpenCode cannot use fails with OpenCode's own reason, not its generic server error",async()=>{
  let fixture;
  const generic={name:"UnknownError",data:{message:"Unexpected server error. Check server logs for details.",ref:"err_e535bfcf"}};
  const reason="Model not found: opencode/no-such-model. Did you mean: gpt-5-nano?";
  fixture=await fakeOpenCode({routes:{"POST /session/ses_fixture/message":({json})=>{
    // OpenCode answers the prompt with a generic error and publishes the reason as session.error just after.
    json(500,generic);
    setTimeout(()=>{
      fixture.emit({type:"session.error",properties:{sessionID:"ses_fixture",error:{name:"UnknownError",data:{message:reason}}}});
      // The same reason again, with OpenCode's exception name in front and its stack trace after.
      fixture.emit({type:"session.error",properties:{sessionID:"ses_fixture",error:{name:"UnknownError",data:{message:`ProviderModelNotFoundError: ${reason}\n    at resolve (src/provider.ts:12:3)\n    at async prompt (src/session.ts:40:1)`}}}});
    },150);
  }}});
  const {session,updates}=await startedSession(fixture);
  try{
    await assert.rejects(()=>session.prompt([{type:"text",text:"hello"}]),{message:`OpenCode could not get a reply from huggingface/zai-org/GLM-5.3-Flash: ${reason}`});
    await delay(300);
    assert.deepEqual(updates.filter(update=>update.sessionUpdate==="runtime_error").map(update=>update.message),[],"the same reason is not shown a second time");
    // A generic error with no reason after it still ends the turn, once the short wait is over.
    const quiet=await fakeOpenCode({routes:{"POST /session/ses_fixture/message":({json})=>json(500,generic)}});
    const second=await startedSession(quiet);
    try{await assert.rejects(()=>second.session.prompt([{type:"text",text:"hello"}]),{message:"OpenCode could not get a reply from huggingface/zai-org/GLM-5.3-Flash: Unexpected server error. Check server logs for details."})}
    finally{await second.session.close();await quiet.close()}
  }finally{await session.close();await fixture.close()}
});

test("OpenCode's reasoning text streams as the model's thinking, apart from its reply",async()=>{
  let pending=null;
  const fixture=await fakeOpenCode({routes:{"POST /session/ses_fixture/message":({json})=>{pending=json}}});
  const {session,updates}=await startedSession(fixture);
  const of=kind=>updates.filter(update=>update.sessionUpdate===kind).map(update=>update.content.text).join("");
  try{
    const running=session.prompt([{type:"text",text:"Think first"}]);
    await eventually(()=>pending);
    fixture.emit({type:"message.updated",properties:{sessionID:"ses_fixture",info:{id:"msg_a1",sessionID:"ses_fixture",role:"assistant"}}});
    fixture.emit({type:"message.part.updated",properties:{sessionID:"ses_fixture",part:{id:"prt_r",messageID:"msg_a1",sessionID:"ses_fixture",type:"reasoning",text:""}}});
    fixture.emit({type:"message.part.delta",properties:{sessionID:"ses_fixture",messageID:"msg_a1",partID:"prt_r",field:"text",delta:"Weighing "}});
    fixture.emit({type:"message.part.delta",properties:{sessionID:"ses_fixture",messageID:"msg_a1",partID:"prt_r",field:"text",delta:"options"}});
    fixture.emit({type:"message.part.updated",properties:{sessionID:"ses_fixture",part:{id:"prt_r",messageID:"msg_a1",sessionID:"ses_fixture",type:"reasoning",text:"Weighing options."}}});
    await eventually(()=>of("agent_thought_chunk")==="Weighing options.",{message:"the reasoning text did not stream"});
    assert.deepEqual([...new Set(updates.filter(update=>update.sessionUpdate==="agent_thought_chunk").map(update=>update.messageId))],["prt_r"],"each reasoning part is a thought of its own");
    pending(200,{info:{id:"msg_a1",parentID:"msg_u1",role:"assistant",tokens:{}},parts:[{id:"prt_1",type:"text",text:"Answer"}]});
    await running;
    assert.equal(of("agent_message_chunk"),"Answer");
  }finally{await session.close();await fixture.close()}
});

test("OpenCode's catalog carries model and provider names, reasoning levels, and the agents and commands a new chat offers",async()=>{
  const providers={connected:["opencode","openai"],default:{opencode:"muse",openai:"gpt"},all:[
    {id:"opencode",name:"OpenCode Zen",models:{muse:{id:"muse",name:"Muse Spark 1.3 Free",limit:{context:200000},variants:{minimal:{},low:{},medium:{},high:{},xhigh:{}}}}},
    {id:"openai",name:"OpenAI",models:{gpt:{id:"gpt",name:"GPT",variants:{low:{},high:{}}},mini:{id:"mini",name:"Mini"}}},
  ]};
  const agents=[{name:"build",mode:"primary",permission:[]},{name:"plan",mode:"all",permission:[]},{name:"general",mode:"subagent",permission:[]},{name:"summary",mode:"primary",hidden:true,permission:[]}];
  const fixture=await fakeOpenCode({providers,agents,commands:[{name:"init",description:"create AGENTS.md"}],skills:[{name:"pdf",description:"PDF tools"}]});
  try{
    const catalog=await discoverOpenCodeModelCatalog({cwd:"/repo",serverUrl:fixture.url});
    assert.deepEqual(catalog.metadata,[
      {id:"opencode/muse",name:"Muse Spark 1.3 Free",provider:"opencode",agent:"OpenCode",upstreamProvider:"OpenCode Zen",contextWindow:200000,reasoningEfforts:["minimal","low","medium","high","xhigh"],defaultReasoningEffort:"medium"},
      {id:"openai/gpt",name:"GPT",provider:"opencode",agent:"OpenCode",upstreamProvider:"OpenAI",reasoningEfforts:["low","high"],defaultReasoningEffort:"high"},
      {id:"openai/mini",name:"Mini",provider:"opencode",agent:"OpenCode",upstreamProvider:"OpenAI"},
    ]);
    assert.deepEqual(catalog.connectedProviders,["opencode","openai"]);
    assert.deepEqual({commands:catalog.inventory.commands.map(item=>item.name),skills:catalog.inventory.skills.map(item=>item.name),agents:catalog.inventory.agents.map(item=>item.name)},{commands:["init"],skills:["pdf"],agents:["build","plan"]});
  }finally{await fixture.close()}
});

test("a failed OpenCode reply ends the turn with one clear error that names the model",async()=>{
  const error={name:"APIError",data:{message:"Payment Required: You have no remaining credits.",statusCode:402,isRetryable:false}};
  let fixture;
  fixture=await fakeOpenCode({routes:{"POST /session/ses_fixture/message":async({json})=>{
    // OpenCode publishes session.error and then answers the prompt with the failed assistant message.
    fixture.emit({type:"session.error",properties:{sessionID:"ses_fixture",error}});await delay(100);
    json(200,{info:{id:"msg_a1",parentID:"msg_u1",role:"assistant",error},parts:[]});
    await delay(50);fixture.emit({type:"session.error",properties:{sessionID:"ses_fixture",error}});
  }}});
  const {session,updates}=await startedSession(fixture);
  try{
    await assert.rejects(()=>session.prompt([{type:"text",text:"hello"}],{messageId:"turn-1"}),{message:"OpenCode could not get a reply from huggingface/zai-org/GLM-5.3-Flash: Payment Required: You have no remaining credits.",providerMessageId:"msg_u1",assistantMessageId:"msg_a1"});
    // A later, different session error still reaches the conversation; the failed turn's own error is not shown a second time.
    await delay(150);
    fixture.emit({type:"session.error",properties:{sessionID:"ses_fixture",error:{name:"UnknownError",data:{message:"Snapshot failed"}}}});
    await eventually(()=>updates.some(update=>update.sessionUpdate==="runtime_error"));
    assert.deepEqual(updates.filter(update=>update.sessionUpdate==="runtime_error").map(update=>update.message),["Snapshot failed"]);
  }finally{await session.close();await fixture.close()}
});

test("a session error during an OpenCode turn that still finishes is shown once, after the turn",async()=>{
  const error={name:"UnknownError",data:{message:"Snapshot failed"}};
  let fixture;
  fixture=await fakeOpenCode({routes:{"POST /session/ses_fixture/message":async({json})=>{
    fixture.emit({type:"session.error",properties:{sessionID:"ses_fixture",error}});await delay(100);
    json(200,{info:{id:"msg_a1",parentID:"msg_u1",role:"assistant",tokens:{}},parts:[{id:"prt_1",type:"text",text:"Done"}]});
  }}});
  const {session,updates}=await startedSession(fixture);
  try{
    assert.equal((await session.prompt([{type:"text",text:"hello"}])).stopReason,"end_turn");
    assert.deepEqual(updates.filter(update=>update.sessionUpdate==="runtime_error").map(update=>update.message),["Snapshot failed"]);
    fixture.emit({type:"session.error",properties:{sessionID:"ses_fixture",error}});await delay(150);
    assert.equal(updates.filter(update=>update.sessionUpdate==="runtime_error").length,1,"the same error is not repeated");
  }finally{await session.close();await fixture.close()}
});

test("OpenCode 1.x text deltas stream into the conversation, and the part's last update does not repeat them",async()=>{
  let pending=null;
  const fixture=await fakeOpenCode({routes:{"POST /session/ses_fixture/message":({json})=>{pending=json}}});
  const {session,updates}=await startedSession(fixture);
  const chunks=()=>updates.filter(update=>update.sessionUpdate==="agent_message_chunk").map(update=>update.content.text);
  const part=(id,type,text)=>({type:"message.part.updated",properties:{sessionID:"ses_fixture",part:{id,messageID:"msg_a1",sessionID:"ses_fixture",type,text}}});
  const delta=(partID,text,sessionID="ses_fixture")=>({type:"message.part.delta",properties:{sessionID,messageID:"msg_a1",partID,field:"text",delta:text}});
  try{
    const running=session.prompt([{type:"text",text:"Count to three"}]);
    await eventually(()=>pending);
    // OpenCode 1.18: the text part starts empty, grows through deltas and ends with one update that carries the full text.
    fixture.emit({type:"message.updated",properties:{sessionID:"ses_fixture",info:{id:"msg_a1",sessionID:"ses_fixture",role:"assistant"}}});
    fixture.emit(part("prt_1","text",""));
    for(const text of ["1\n","2\n","3"])fixture.emit(delta("prt_1",text));
    // Reasoning deltas and another session's deltas are not reply text.
    fixture.emit(part("prt_r","reasoning",""));fixture.emit(delta("prt_r","thinking"));fixture.emit(delta("prt_1","other session","ses_other"));
    await eventually(()=>chunks().join("")==="1\n2\n3",{message:"the reply was not streamed"});
    fixture.emit(part("prt_1","text","1\n2\n3"));await delay(100);
    pending(200,{info:{id:"msg_a1",parentID:"msg_u1",role:"assistant",tokens:{}},parts:[{id:"prt_1",type:"text",text:"1\n2\n3"}]});
    assert.equal((await running).stopReason,"end_turn");
    assert.deepEqual(chunks(),["1\n","2\n","3"],"each piece of text reaches the conversation once");
  }finally{await session.close();await fixture.close()}
});

test("an OpenCode prompt the server rejects ends the turn with that reason",async()=>{
  const fixture=await fakeOpenCode({routes:{"POST /session/ses_fixture/message":({json})=>json(400,{name:"BadRequest",data:{message:"Session ses_fixture is busy"}})}});
  const {session}=await startedSession(fixture);
  try{await assert.rejects(()=>session.prompt([{type:"text",text:"hello"}]),{message:"OpenCode could not get a reply from huggingface/zai-org/GLM-5.3-Flash: Session ses_fixture is busy"})}
  finally{await session.close();await fixture.close()}
});

test("cancelling an OpenCode turn ends it as cancelled instead of failed",async()=>{
  let pending=null;
  const fixture=await fakeOpenCode({routes:{
    "POST /session/ses_fixture/message":({json})=>{pending=json},
    "POST /session/ses_fixture/abort":({json})=>{pending?.(200,ABORTED_REPLY);json(200,true)},
  }});
  const {session,updates}=await startedSession(fixture);
  try{
    const running=session.prompt([{type:"text",text:"long task"}]);
    await eventually(()=>pending);
    await session.cancel();
    assert.equal((await running).stopReason,"cancelled");
    fixture.emit({type:"session.error",properties:{sessionID:"ses_fixture",error:ABORTED_REPLY.info.error}});
    await delay(150);
    assert.equal(updates.some(update=>update.sessionUpdate==="runtime_error"),false,"Trebell's own stop is not reported as an error");
  }finally{await session.close();await fixture.close()}
});

test("closing the session ends a waiting OpenCode turn at once",async()=>{
  const fixture=await fakeOpenCode({routes:{"POST /session/ses_fixture/message":()=>{}}});
  const {session}=await startedSession(fixture);
  try{
    const running=session.prompt([{type:"text",text:"long task"}]);
    await eventually(()=>fixture.called("POST /session/ses_fixture/message").length);
    await session.close();
    assert.equal((await running).stopReason,"cancelled");
  }finally{await session.close();await fixture.close()}
});

test("a retry OpenCode would only make hours later stops the turn with the provider's reason instead of hanging",async()=>{
  let pending=null;
  const fixture=await fakeOpenCode({routes:{
    "POST /session/ses_fixture/message":({json})=>{pending=json},
    "POST /session/ses_fixture/abort":({json})=>{pending?.(200,ABORTED_REPLY);json(200,true)},
  }});
  const {session}=await startedSession(fixture);
  try{
    const running=session.prompt([{type:"text",text:"hello"}]);running.catch(()=>{});
    await eventually(()=>pending);
    fixture.emit({type:"session.status",properties:{sessionID:"ses_fixture",status:{type:"retry",attempt:1,message:"Rate limit reached for this account",next:Date.now()+2*3_600_000}}});
    await assert.rejects(running,/^Error: Rate limit reached for this account\. OpenCode would retry huggingface\/zai-org\/GLM-5\.3-Flash only in about 2 hours, so Trebell stopped the turn/);
    assert.equal(fixture.called("POST /session/ses_fixture/abort").length,1,"the waiting OpenCode turn is aborted");
  }finally{await session.close();await fixture.close()}
});

// Node's fetch gives up on response headers after 300 seconds; the test lowers that limit so the behaviour shows in seconds. undici checks
// that deadline on a coarse (about half a second) clock, so the late reply comes well after any point at which it can fire.
const LATE_HEADERS_MS=3000;
async function withShortFetchHeaderTimeout(warmUrl,timeoutMs,run){
  const key=Symbol.for("undici.globalDispatcher.1");
  await fetch(warmUrl).then(response=>response.arrayBuffer());
  const previous=globalThis[key],Agent=previous?.constructor;
  if(typeof Agent!=="function")return false;
  const agent=new Agent({headersTimeout:timeoutMs});globalThis[key]=agent;
  try{await run();return true}finally{globalThis[key]=previous;await agent.close().catch(()=>{})}
}

test("an OpenCode turn that outlasts Node's fetch header timeout still returns its reply",async t=>{
  // OpenCode 1.x sends the prompt's response headers only when the whole turn is done.
  const slowly=({json})=>{setTimeout(()=>json(200,{info:{id:"msg_a1",parentID:"msg_u1",role:"assistant",tokens:{}},parts:[{id:"prt_1",type:"text",text:"DONE"}]}),LATE_HEADERS_MS)};
  const fixture=await fakeOpenCode({routes:{"POST /session/ses_fixture/message":slowly,"POST /slow":slowly}});
  const {session}=await startedSession(fixture);
  try{
    const ran=await withShortFetchHeaderTimeout(fixture.url+"/config",100,async()=>{
      await assert.rejects(fetch(fixture.url+"/slow",{method:"POST",body:"{}"}),error=>error?.cause?.code==="UND_ERR_HEADERS_TIMEOUT","Node's fetch drops a reply whose headers come late");
      const result=await session.prompt([{type:"text",text:"a long refactor"}]);
      assert.equal(result.stopReason,"end_turn");assert.equal(result.providerMessageId,"msg_u1");
    });
    if(!ran)t.skip("this runtime does not expose Node's fetch dispatcher");
  }finally{await session.close();await fixture.close()}
});

test("the long-request transport keeps headers, status, empty bodies and cancellation",async()=>{
  const fixture=await fakeOpenCode({routes:{
    "POST /echo":({req,body,res})=>{res.writeHead(201,{"content-type":"application/json","x-seen":String(req.headers["x-opencode-directory"])});res.end(JSON.stringify({body,encoding:req.headers["accept-encoding"]}))},
    "POST /empty":({res})=>{res.writeHead(204);res.end()},
    "POST /reset":({res})=>{res.writeHead(205);res.end()},
    "POST /never":()=>{},
  }});
  try{
    const echo=await openCodeLongRequestFetch(new Request(fixture.url+"/echo",{method:"POST",headers:{"content-type":"application/json","x-opencode-directory":"%2Frepo"},body:JSON.stringify({a:1})}));
    assert.equal(echo.status,201);assert.equal(echo.headers.get("x-seen"),"%2Frepo");
    assert.deepEqual(await echo.json(),{body:{a:1},encoding:"identity"});
    const empty=await openCodeLongRequestFetch(fixture.url+"/empty",{method:"POST"});
    assert.equal(empty.status,204);assert.equal(empty.body,null);
    // Every status that has no body (a 205 included) becomes an empty response rather than an error thrown inside Node's HTTP client.
    const reset=await openCodeLongRequestFetch(fixture.url+"/reset",{method:"POST",body:"{}"});
    assert.equal(reset.status,205);assert.equal(reset.body,null);
    const controller=new AbortController();
    const waiting=openCodeLongRequestFetch(fixture.url+"/never",{method:"POST",body:"{}",signal:controller.signal});
    setTimeout(()=>controller.abort(),50);
    await assert.rejects(waiting,{name:"AbortError"});
  }finally{await fixture.close()}
});

test("OpenCode permission requests (permission.asked) are answered, so a turn never waits forever",async()=>{
  const fixture=await fakeOpenCode();const asked=[];
  const {session}=await startedSession(fixture,{permissionMode:"supervised",onPermission:async request=>{asked.push(request.params);return "accept"}});
  try{
    fixture.emit({type:"permission.asked",properties:{id:"per_1",sessionID:"ses_fixture",permission:"edit",patterns:["src/app.js"],metadata:{filepath:"src/app.js"},always:["*"],tool:{messageID:"msg_a1",callID:"call_1"}}});
    await eventually(()=>fixture.called("POST /permission/per_1/reply").length);
    assert.deepEqual(fixture.called("POST /permission/per_1/reply")[0].body,{reply:"once"});
    assert.equal(asked.length,1);
    assert.deepEqual({title:asked[0].toolCall.title,toolCallId:asked[0].toolCall.toolCallId,kind:asked[0].toolCall.kind,permissionType:asked[0].permissionType},{title:"Edit files: src/app.js",toolCallId:"call_1",kind:"edit",permissionType:"edit"});
    // Requests for another session are not answered by this one.
    fixture.emit({type:"permission.asked",properties:{id:"per_other",sessionID:"ses_other",permission:"edit",patterns:[],metadata:{},always:[]}});
    fixture.emit({type:"permission.asked",properties:{id:"per_2",sessionID:"ses_fixture",permission:"bash",patterns:["rm -rf build"],metadata:{},always:[]}});
    await eventually(()=>fixture.called("POST /permission/per_2/reply").length);
    assert.equal(fixture.called("POST /permission/per_other/reply").length,0);
  }finally{await session.close();await fixture.close()}
  // Full access allows without asking, and an OpenCode without the newer reply route gets the session-scoped one. The automatic
  // answer is "once": OpenCode's "always" would stay in its server's approvals.
  const legacy=await fakeOpenCode({routes:{"POST /permission/per_3/reply":({json})=>json(404,{name:"NotFoundError",data:{message:"no route"}})}});
  const full=await startedSession(legacy,{permissionMode:"full",onPermission:async()=>{throw new Error("full access does not ask")}});
  try{
    legacy.emit({type:"permission.asked",properties:{id:"per_3",sessionID:"ses_fixture",permission:"bash",patterns:["npm test"],metadata:{},always:["npm *"]}});
    await eventually(()=>legacy.called("POST /session/ses_fixture/permissions/per_3").length);
    assert.deepEqual(legacy.called("POST /session/ses_fixture/permissions/per_3")[0].body,{response:"once"});
  }finally{await full.session.close();await legacy.close()}
});

test("OpenCode requests Auto allows are answered once, so nothing is remembered after a switch to Supervised; the user's own Always allow is kept",async()=>{
  // OpenCode keeps an "always" answer in its server's approvals, which outrank the session's rules: an automatic "always" in Auto would
  // let the same edits and commands run unasked once the thread is back in Supervised.
  const fixture=await fakeOpenCode();const asked=[];
  const {session}=await startedSession(fixture,{permissionMode:"auto",onPermission:async request=>{asked.push(request.params.permissionType);return "acceptForSession"}});
  try{
    fixture.emit({type:"permission.asked",properties:{id:"per_edit",sessionID:"ses_fixture",permission:"edit",patterns:["src/app.js"],metadata:{filepath:"src/app.js"},always:["*"]}});
    fixture.emit({type:"permission.asked",properties:{id:"per_bash",sessionID:"ses_fixture",permission:"bash",patterns:["npm test"],metadata:{},always:["npm *"]}});
    await eventually(()=>fixture.called("POST /permission/per_edit/reply").length&&fixture.called("POST /permission/per_bash/reply").length);
    assert.deepEqual(fixture.called("POST /permission/per_edit/reply").map(call=>call.body),[{reply:"once"}]);
    assert.deepEqual(fixture.called("POST /permission/per_bash/reply").map(call=>call.body),[{reply:"once"}]);
    assert.deepEqual(asked,[],"Auto answers these itself");
    // Back in Supervised the user is asked, and the user's own "Always allow" is OpenCode's "always".
    await session.setPermissionMode("supervised");
    fixture.emit({type:"permission.asked",properties:{id:"per_edit_2",sessionID:"ses_fixture",permission:"edit",patterns:["src/app.js"],metadata:{filepath:"src/app.js"},always:["*"]}});
    await eventually(()=>fixture.called("POST /permission/per_edit_2/reply").length);
    assert.deepEqual(asked,["edit"]);
    assert.deepEqual(fixture.called("POST /permission/per_edit_2/reply").map(call=>call.body),[{reply:"always"}]);
  }finally{await session.close();await fixture.close()}
});

test("an OpenCode permission request the app never answered is refused, and the session still handles later requests",async()=>{
  const fixture=await fakeOpenCode();let asked=0;
  // The first approval's wait fails as the relay's does when the app closes; one its own time-out ends is told so (opencode-approval-unanswered.test.mjs).
  const {session}=await startedSession(fixture,{permissionMode:"supervised",onPermission:async()=>{if(++asked===1)throw new Error("The relay closed");return "accept"}});
  try{
    fixture.emit({type:"permission.asked",properties:{id:"per_1",sessionID:"ses_fixture",permission:"external_directory",patterns:["/outside/*"],metadata:{},always:[]}});
    await eventually(()=>fixture.called("POST /permission/per_1/reply").length,{message:"OpenCode was left waiting for an answer"});
    assert.deepEqual(fixture.called("POST /permission/per_1/reply")[0].body,{reply:"reject",message:"The external_directory request (/outside/*) was declined. Do not retry it; continue without it, and tell the user what it would need."});
    fixture.emit({type:"permission.asked",properties:{id:"per_2",sessionID:"ses_fixture",permission:"bash",patterns:["npm test"],metadata:{},always:[]}});
    await eventually(()=>fixture.called("POST /permission/per_2/reply").length,{message:"the session stopped reading OpenCode's events"});
    assert.deepEqual(fixture.called("POST /permission/per_2/reply")[0].body,{reply:"once"});
  }finally{await session.close();await fixture.close()}
});

// A call whose request the thread's access level refused unasked did not fail: its row says it was not allowed and why (L10-F-4).
test("an OpenCode call whose request the access level refused reads as not allowed, with why, on its row",async()=>{
  const fixture=await fakeOpenCode();
  const {session,updates}=await startedSession(fixture,{permissionMode:"read-only",onPermission:async()=>{throw new Error("Read only refuses without asking")}});
  try{
    fixture.emit({type:"message.updated",properties:{sessionID:"ses_fixture",info:{id:"msg_ro",sessionID:"ses_fixture",role:"assistant"}}});
    fixture.emit({type:"message.part.updated",properties:{sessionID:"ses_fixture",part:{id:"prt_ro",messageID:"msg_ro",sessionID:"ses_fixture",type:"tool",tool:"bash",callID:"call_ro",state:{status:"running",input:{command:"npm test"}}}}});
    fixture.emit({type:"permission.asked",properties:{id:"per_ro",sessionID:"ses_fixture",permission:"bash",patterns:["npm test"],metadata:{},always:[],tool:{messageID:"msg_ro",callID:"call_ro"}}});
    await eventually(()=>fixture.called("POST /permission/per_ro/reply").length);
    fixture.emit({type:"message.part.updated",properties:{sessionID:"ses_fixture",part:{id:"prt_ro",messageID:"msg_ro",sessionID:"ses_fixture",type:"tool",tool:"bash",callID:"call_ro",state:{status:"error",input:{command:"npm test"},error:"The user rejected permission to use this specific tool call."}}}});
    await eventually(()=>updates.some(update=>update.toolCallId==="call_ro"&&update.status==="failed"));
    const ended=updates.filter(update=>update.toolCallId==="call_ro").at(-1);
    assert.equal(ended.notAllowed,"Read only does not allow changes or commands.");
    assert.deepEqual(agentToolLifecycle(ended).item.refusal,{status:"notAllowed",text:"Not run: Read only does not allow changes or commands."});
    // A call that ran and failed still failed.
    fixture.emit({type:"message.part.updated",properties:{sessionID:"ses_fixture",part:{id:"prt_ls",messageID:"msg_ro",sessionID:"ses_fixture",type:"tool",tool:"ls",callID:"call_ls",state:{status:"error",input:{},error:"no such folder"}}}});
    await eventually(()=>updates.some(update=>update.toolCallId==="call_ls"&&update.status==="failed"));
    assert.equal(updates.filter(update=>update.toolCallId==="call_ls").at(-1).notAllowed,undefined);
  }finally{await session.close();await fixture.close()}
});

// A reject without a message is OpenCode's stop: it ends the whole run, and the person sees the turn stopped with no answer. So a
// refusal by the thread's mode or by the user carries its reason, which OpenCode hands the model as the tool's answer; only a Stop
// (the approval card's cancel) is sent bare.
test("an OpenCode refusal carries its reason so the model answers instead of OpenCode ending the run, and only a Stop is sent bare",async()=>{
  const quiet=await fakeOpenCode();
  const readOnly=await startedSession(quiet,{permissionMode:"read-only",onPermission:async()=>{throw new Error("Read only refuses without asking")}});
  try{
    quiet.emit({type:"permission.asked",properties:{id:"per_ro",sessionID:"ses_fixture",permission:"bash",patterns:["node -e \"console.log('hi')\""],metadata:{},always:[]}});
    await eventually(()=>quiet.called("POST /permission/per_ro/reply").length);
    assert.deepEqual(quiet.called("POST /permission/per_ro/reply")[0].body,{reply:"reject",message:"The bash request (node -e \"console.log('hi')\") was refused: this thread is in Trebell's Read only mode. Do not retry it; continue without it, and tell the user what it would need."});
  }finally{await readOnly.session.close();await quiet.close()}
  const fixture=await fakeOpenCode(),answers=["decline","cancel"];
  const supervised=await startedSession(fixture,{permissionMode:"supervised",onPermission:async()=>answers.shift()});
  try{
    fixture.emit({type:"permission.asked",properties:{id:"per_deny",sessionID:"ses_fixture",permission:"edit",patterns:["src/app.js"],metadata:{filepath:"src/app.js"},always:["*"]}});
    await eventually(()=>fixture.called("POST /permission/per_deny/reply").length);
    assert.deepEqual(fixture.called("POST /permission/per_deny/reply")[0].body,{reply:"reject",message:"The edit request (src/app.js) was declined. Do not retry it; continue without it, and tell the user what it would need."});
    fixture.emit({type:"permission.asked",properties:{id:"per_stop",sessionID:"ses_fixture",permission:"bash",patterns:["npm test"],metadata:{},always:[]}});
    await eventually(()=>fixture.called("POST /permission/per_stop/reply").length);
    assert.deepEqual(fixture.called("POST /permission/per_stop/reply")[0].body,{reply:"reject"},"a Stop ends OpenCode's run");
  }finally{await supervised.session.close();await fixture.close()}
});

test("a subagent's permission requests, questions and far-off retries (OpenCode runs it in a child session) never hold the turn",async()=>{
  let pending=null;
  const sessions={ses_child:{id:"ses_child",parentID:"ses_fixture"},ses_grandchild:{id:"ses_grandchild",parentID:"ses_child"},ses_other:{id:"ses_other"}};
  const fixture=await fakeOpenCode({routes:{
    ...Object.fromEntries(Object.entries(sessions).map(([id,info])=>[`GET /session/${id}`,({json})=>json(200,info)])),
    "POST /permission/per_legacy/reply":({json})=>json(404,{name:"NotFoundError",data:{message:"no route"}}),
    "POST /session/ses_fixture/message":({json})=>{pending=json},
    "POST /session/ses_fixture/abort":({json})=>{pending?.(200,ABORTED_REPLY);json(200,true)},
  }});
  const titles=[];
  const {session}=await startedSession(fixture,{onPermission:async request=>{titles.push(request.params.toolCall.title);return "accept"},onQuestion:async()=>({q1:"Yes"})});
  try{
    fixture.emit({type:"permission.asked",properties:{id:"per_child",sessionID:"ses_child",permission:"external_directory",patterns:["/outside/*"],metadata:{},always:[]}});
    fixture.emit({type:"question.asked",properties:{id:"que_grandchild",sessionID:"ses_grandchild",questions:[{question:"Proceed?",header:"Proceed",options:[{label:"Yes",description:""}]}]}});
    fixture.emit({type:"permission.asked",properties:{id:"per_other",sessionID:"ses_other",permission:"edit",patterns:["notes.md"],metadata:{},always:[]}});
    // An OpenCode without the newer reply route gets the subagent session's own route.
    fixture.emit({type:"permission.asked",properties:{id:"per_legacy",sessionID:"ses_child",permission:"bash",patterns:["ls"],metadata:{},always:[]}});
    await eventually(()=>fixture.called("POST /session/ses_child/permissions/per_legacy").length,{message:"the subagent's request was left waiting"});
    assert.deepEqual(fixture.called("POST /permission/per_child/reply").map(call=>call.body),[{reply:"once"}]);
    assert.deepEqual(fixture.called("POST /question/que_grandchild/reply").map(call=>call.body),[{answers:[["Yes"]]}]);
    assert.deepEqual(fixture.called("POST /session/ses_child/permissions/per_legacy").map(call=>call.body),[{response:"once"}]);
    assert.equal(fixture.called("POST /permission/per_other/reply").length+fixture.called("POST /session/ses_other/permissions/per_other").length,0,"a session outside this one's family is not answered");
    assert.deepEqual(titles,["Use a folder outside the workspace: /outside/*","Run command: ls"]);
    assert.equal(fixture.called("GET /session/ses_child").length,1,"a session's family is looked up once");
    // A subagent waiting hours for its retry holds the turn too: the turn stops and both sessions are aborted.
    const running=session.prompt([{type:"text",text:"Delegate the search to a subagent"}]);running.catch(()=>{});
    await eventually(()=>pending);
    fixture.emit({type:"session.status",properties:{sessionID:"ses_child",status:{type:"retry",attempt:1,message:"Usage limit reached",next:Date.now()+3*3_600_000}}});
    await assert.rejects(running,/^Error: A subagent's model request failed: Usage limit reached\. OpenCode would retry only in about 3 hours, so Trebell stopped the turn/);
    assert.equal(fixture.called("POST /session/ses_child/abort").length,1);assert.equal(fixture.called("POST /session/ses_fixture/abort").length,1);
  }finally{await session.close();await fixture.close()}
});

test("OpenCode questions go to Trebell's question prompt and are dismissed rather than left waiting",async()=>{
  const fixture=await fakeOpenCode();const seen=[];
  const {session}=await startedSession(fixture,{onQuestion:async request=>{seen.push(request.input);return {q1:["Postgres"],q2:"Yes"}}});
  const question={id:"que_1",sessionID:"ses_fixture",questions:[
    {question:"Which database?",header:"Database",options:[{label:"Postgres",description:"Relational"},{label:"SQLite",description:"File"}],multiple:false},
    {question:"Add tests?",header:"Tests",options:[{label:"Yes",description:""},{label:"No",description:""}]},
  ]};
  try{
    fixture.emit({type:"question.asked",properties:question});
    await eventually(()=>fixture.called("POST /question/que_1/reply").length);
    assert.deepEqual(fixture.called("POST /question/que_1/reply")[0].body,{answers:[["Postgres"],["Yes"]]});
    assert.deepEqual(seen[0].questions.map(item=>({id:item.id,header:item.header,question:item.question,options:item.options.map(option=>option.label)})),[
      {id:"q1",header:"Database",question:"Which database?",options:["Postgres","SQLite"]},
      {id:"q2",header:"Tests",question:"Add tests?",options:["Yes","No"]},
    ]);
  }finally{await session.close();await fixture.close()}
  const quiet=await fakeOpenCode();const unanswered=await startedSession(quiet,{onQuestion:undefined});
  try{
    quiet.emit({type:"question.asked",properties:{...question,id:"que_2"}});
    await eventually(()=>quiet.called("POST /question/que_2/reject").length);
  }finally{await unanswered.session.close();await quiet.close()}
});

test("an OpenCode 2.x server is reported as incompatible instead of offering no models",async()=>{
  const fixture=await fakeOpenCode({routes:{"GET /provider":({res})=>{res.writeHead(200,{"content-type":"text/html"});res.end("<!doctype html><html><body>OpenCode</body></html>")}}});
  const session=new OpenCodeAgentSession({cwd:"/repo",serverUrl:fixture.url});
  try{
    await assert.rejects(()=>session.start({}),{message:OPENCODE_UNSUPPORTED_SERVER});
    await assert.rejects(()=>discoverOpenCodeModelCatalog({cwd:"/repo",serverUrl:fixture.url}),{message:OPENCODE_UNSUPPORTED_SERVER});
  }finally{await session.close();await fixture.close()}
});

// A stand-in `opencode serve` process: `node serve --hostname=... --port=N` runs this file from the working folder.
const FAKE_SERVE=String.raw`
const http=require("node:http");
const port=Number((process.argv.find(arg=>arg.startsWith("--port="))||"").slice(7)),mode=process.env.FAKE_OPENCODE_MODE||"v1";
if(mode==="crash"){process.stdout.write("starting\nserver password hunter2-secret\n");process.exit(3)}
const providers=JSON.parse(process.env.FAKE_OPENCODE_PROVIDERS||"{}"),config=JSON.parse(process.env.FAKE_OPENCODE_CONFIG||"{}");
http.createServer((req,res)=>{
  const url=new URL(req.url,"http://127.0.0.1"),json=value=>{res.writeHead(200,{"content-type":"application/json"});res.end(JSON.stringify(value))};
  if(mode==="v2"){res.writeHead(200,{"content-type":"text/html"});res.end("<!doctype html><html></html>");return}
  if(req.method==="GET"&&url.pathname==="/provider")return json(providers);
  if(req.method==="GET"&&url.pathname==="/config")return json(config);
  if(req.method==="POST"&&url.pathname==="/session")return json({id:"ses_spawned"});
  if(req.method==="GET"&&url.pathname==="/event"){res.writeHead(200,{"content-type":"text/event-stream"});res.write("data: "+JSON.stringify({type:"server.connected",properties:{}})+"\n\n");return}
  if(req.method==="GET"&&["/command","/agent","/skill"].includes(url.pathname))return json([]);
  res.writeHead(404,{"content-type":"application/json"});res.end(JSON.stringify({name:"NotFoundError",data:{message:"not found"}}));
}).listen(port,"127.0.0.1",()=>process.stdout.write((mode==="v2"?"":"opencode ")+"server listening on http://127.0.0.1:"+port+"\n"+(mode==="v2"?"server password hunter2-secret\n":"")));
`;
async function fakeServeFolder(t){
  const root=await mkdtemp(join(tmpdir(),"trebell-opencode-serve-"));t.after(()=>rm(root,{recursive:true,force:true,maxRetries:10,retryDelay:100}));
  await writeFile(join(root,"serve"),FAKE_SERVE);
  const state=join(root,"state");await mkdir(join(state,"opencode"),{recursive:true});
  return {root,state,env:(extra={})=>({...process.env,XDG_STATE_HOME:state,FAKE_OPENCODE_PROVIDERS:JSON.stringify(PROVIDERS),FAKE_OPENCODE_CONFIG:"{}",...extra})};
}

test("a Trebell-started OpenCode defaults to the user's recently used model unless a model is configured",async t=>{
  const folder=await fakeServeFolder(t);
  await writeFile(join(folder.state,"opencode","model.json"),modelState([{providerID:"opencode",modelID:"muse-spark-1.3-contributor-free"}]));
  const catalog=await discoverOpenCodeModelCatalog({command:process.execPath,cwd:folder.root,env:folder.env()});
  assert.equal(catalog.preferred,RECENT_MODEL);assert.equal(catalog.models[0],RECENT_MODEL,"the picker lists the default first");
  const session=new OpenCodeAgentSession({command:process.execPath,cwd:folder.root,env:folder.env()});
  try{
    const started=await session.start({});
    assert.equal(started.session.models.currentModelId,RECENT_MODEL);
  }finally{await session.close()}
  const configured=await discoverOpenCodeModelCatalog({command:process.execPath,cwd:folder.root,env:folder.env({FAKE_OPENCODE_CONFIG:JSON.stringify({model:"nvidia/z-ai/glm-5.3-flash"})})});
  assert.equal(configured.preferred,"nvidia/z-ai/glm-5.3-flash");
  // A thread's own model still wins over every default.
  const explicit=new OpenCodeAgentSession({command:process.execPath,cwd:folder.root,env:folder.env()});
  try{assert.equal((await explicit.start({model:PROVIDER_DEFAULT})).session.models.currentModelId,PROVIDER_DEFAULT)}finally{await explicit.close()}
});

test("an OpenCode server that fails to start is not left running and its password never reaches the error",async t=>{
  const folder=await fakeServeFolder(t);
  await assert.rejects(()=>startOpenCodeServer({command:process.execPath,cwd:folder.root,env:folder.env({FAKE_OPENCODE_MODE:"crash"})}),error=>{
    assert.match(error.message,/OpenCode server exited with code 3/);assert.match(error.message,/server password \[redacted\]/);
    assert.equal(error.message.includes("hunter2-secret"),false);return true;
  });
  // A 2.x server starts (its listening line has no "opencode" prefix), is found incompatible and is stopped by the session.
  const session=new OpenCodeAgentSession({command:process.execPath,cwd:folder.root,env:folder.env({FAKE_OPENCODE_MODE:"v2"})});
  await assert.rejects(()=>session.start({}),{message:OPENCODE_UNSUPPORTED_SERVER});
  const child=session.server.child;await session.close();
  await eventually(()=>child.exitCode!==null||child.signalCode!==null,{message:"the incompatible OpenCode server kept running"});
});

// OpenCode 1.x answers every prompt sent to a busy session when the session's loop ends, all with the loop's last message.
function heldPrompts(){
  const held=[],arrived=[];
  const route=({body,json})=>{held.push({body,json});for(const wake of arrived.splice(0))wake()};
  const count=n=>held.length>=n?Promise.resolve():new Promise(resolve=>{const check=()=>held.length>=n?resolve():arrived.push(check);arrived.push(check)});
  return {held,route,count};
}
const answer=(id,parentID,text)=>({info:{id,parentID,role:"assistant",tokens:{}},parts:[{id:`prt_${id}`,type:"text",text}]});

test("a message steered into an OpenCode turn joins the busy session with the turn's model, agent and instructions, and the turn ends with the loop's last answer",async()=>{
  const prompts=heldPrompts(),fixture=await fakeOpenCode({routes:{"POST /session/ses_fixture/message":prompts.route}});
  const {session,updates}=await startedSession(fixture);
  try{
    const turn=session.prompt([{type:"text",text:"Count to 40"}],{agent:"plan"});
    await prompts.count(1);
    const steered=await session.steer([{type:"text",text:"Then say B"},{type:"resource_link",uri:"file:///repo/notes%20%231.md",name:"notes #1.md"}]);
    await prompts.count(2);
    const [first,second]=prompts.held.map(entry=>entry.body);
    assert.deepEqual(steered,{accepted:true,pending:0,providerMessageId:second.messageID});
    assert.ok(second.messageID>first.messageID,"OpenCode orders the steered message after the turn's own");
    assert.deepEqual({model:second.model,agent:second.agent,system:second.system},{model:first.model,agent:"plan",system:first.system});
    assert.deepEqual(second.parts,[{type:"text",text:"Then say B"},{type:"file",mime:"text/markdown",filename:"notes #1.md",url:"file:///repo/notes%20%231.md"}]);
    // The loop took the steered message at its next step; both prompts are answered with its last message.
    for(const entry of prompts.held)entry.json(200,answer("msg_a2",second.messageID,"1..40 B"));
    const result=await turn;
    assert.deepEqual({stopReason:result.stopReason,providerMessageId:result.providerMessageId,assistantMessageId:result.assistantMessageId},{stopReason:"end_turn",providerMessageId:first.messageID,assistantMessageId:"msg_a2"},"the rewind point stays at the turn's first message");
    assert.equal(updates.filter(update=>update.sessionUpdate==="agent_message_chunk").map(update=>update.content.text).join(""),"1..40 B");
    await assert.rejects(()=>session.steer([{type:"text",text:"too late"}]),/no running turn/);
  }finally{await session.close();await fixture.close()}
});

test("an empty message steered into a running OpenCode turn is refused in Trebell's words and nothing reaches OpenCode",async()=>{
  const prompts=heldPrompts(),fixture=await fakeOpenCode({routes:{"POST /session/ses_fixture/message":prompts.route}});
  const {session}=await startedSession(fixture);
  try{
    const turn=session.prompt([{type:"text",text:"Summarize the changelog"}]);
    await prompts.count(1);
    for(const parts of [[],null])await assert.rejects(()=>session.steer(parts),{message:"There is nothing to add to OpenCode's running turn: the message has no text and no attachment."});
    await delay(50);
    assert.equal(prompts.held.length,1,"only the turn's own message was sent");
    prompts.held[0].json(200,answer("msg_a1",prompts.held[0].body.messageID,"Done."));
    assert.equal((await turn).stopReason,"end_turn");
  }finally{await session.close();await fixture.close()}
});

test("a message steered into an OpenCode turn as its loop ends is answered by the next loop, and the turn waits for that answer",async()=>{
  const prompts=heldPrompts(),fixture=await fakeOpenCode({routes:{"POST /session/ses_fixture/message":prompts.route}});
  const {session}=await startedSession(fixture);
  try{
    let settled=false;const turn=session.prompt([{type:"text",text:"Fix the parser"}]).finally(()=>{settled=true});
    await prompts.count(1);await session.steer([{type:"text",text:"and add a test"}]);await prompts.count(2);
    const [first,second]=prompts.held;
    first.json(200,answer("msg_a1",first.body.messageID,"Fixed."));
    await delay(150);
    assert.equal(settled,false,"the turn is not over while the steered message waits for its answer");
    second.json(200,answer("msg_a2",second.body.messageID,"Test added."));
    const result=await turn;
    assert.deepEqual({providerMessageId:result.providerMessageId,assistantMessageId:result.assistantMessageId},{providerMessageId:first.body.messageID,assistantMessageId:"msg_a2"});
  }finally{await session.close();await fixture.close()}
});

test("a steered message OpenCode refuses leaves the OpenCode turn's answer and tells the user, and a stopped steered turn ends as cancelled",async()=>{
  const prompts=heldPrompts(),fixture=await fakeOpenCode({routes:{"POST /session/ses_fixture/message":prompts.route}});
  const {session,updates}=await startedSession(fixture);
  try{
    const turn=session.prompt([{type:"text",text:"Fix the parser"}]);
    await prompts.count(1);await session.steer([{type:"text",text:"and add a test"}]);await prompts.count(2);
    prompts.held[1].json(400,{name:"BadRequest",data:{message:"Session ses_fixture is busy"}});
    prompts.held[0].json(200,answer("msg_a1",prompts.held[0].body.messageID,"Fixed."));
    const result=await turn;
    assert.deepEqual({stopReason:result.stopReason,assistantMessageId:result.assistantMessageId},{stopReason:"end_turn",assistantMessageId:"msg_a1"});
    assert.deepEqual(updates.filter(update=>update.sessionUpdate==="runtime_error").map(update=>update.message),["OpenCode did not take the message sent during the turn: Session ses_fixture is busy"]);

    const stopped=session.prompt([{type:"text",text:"Refactor"}]);
    await prompts.count(3);await session.steer([{type:"text",text:"keep the API"}]);await prompts.count(4);
    await session.cancel();
    for(const entry of prompts.held.slice(2))entry.json(200,ABORTED_REPLY);
    const cancelled=await stopped;
    assert.deepEqual({stopReason:cancelled.stopReason,providerMessageId:cancelled.providerMessageId},{stopReason:"cancelled",providerMessageId:prompts.held[2].body.messageID});
    await assert.rejects(()=>session.steer([{type:"text",text:"after stop"}]),/no running turn/);
  }finally{await session.close();await fixture.close()}
});

test("OpenCode gets images, PDFs and other files as file parts, and audio and video by their saved path",async()=>{
  const fixture=await fakeOpenCode();
  const {session}=await startedSession(fixture);
  try{
    const link=(uri,name)=>({type:"resource_link",uri,name});
    await session.prompt([{type:"text",text:"Look"},link("file:///repo/shot.png","shot.png"),link("file:///repo/spec.pdf","spec.pdf"),link("file:///repo/src/app.mjs","app.mjs"),link("file:///repo/memo.mp3","memo.mp3"),link("file:///repo/demo%20clip.mp4","demo clip.mp4")]);
    assert.deepEqual(fixture.called("POST /session/ses_fixture/message")[0].body.parts,[
      {type:"text",text:"Look"},
      {type:"file",mime:"image/png",filename:"shot.png",url:"file:///repo/shot.png"},
      {type:"file",mime:"application/pdf",filename:"spec.pdf",url:"file:///repo/spec.pdf"},
      {type:"file",mime:"text/plain",filename:"app.mjs",url:"file:///repo/src/app.mjs"},
      // OpenCode would read these as text and fail ("Cannot read binary file"); the agent gets where they are instead.
      {type:"text",text:'[Audio attachment "memo.mp3" at /repo/memo.mp3]'},
      {type:"text",text:'[Video attachment "demo clip.mp4" at /repo/demo clip.mp4]'},
    ]);
  }finally{await session.close();await fixture.close()}
});

// A session closed while `opencode serve` still starts (the relay closing or resetting) had no server to stop then: it stops the
// server once that is up, and its start fails rather than going on against a server nobody will stop.
test("an OpenCode session closed while its server starts stops that server and does not start",async t=>{
  const root=await mkdtemp(join(tmpdir(),"trebell-opencode-close-starting-"));
  t.after(()=>rm(root,{recursive:true,force:true,maxRetries:20,retryDelay:100}));
  // With node as the command, `serve --hostname=... --port=...` runs this file: it says it listens a moment later and stays up.
  await writeFile(join(root,"serve"),"setTimeout(()=>process.stdout.write('opencode server listening on http://127.0.0.1:9 \\n'),400);setInterval(()=>{},1000);","utf8");
  const session=new OpenCodeAgentSession({command:process.execPath,cwd:root});
  const starting=session.start().then(()=>null,error=>error);
  await delay(100);await session.close();
  const error=await starting;
  assert.match(String(error?.message),/^OpenCode was stopped while it started\.$/);
  const pid=session.server?.child?.pid;assert.ok(pid,"the server came up");
  await eventually(()=>{try{process.kill(pid,0);return false}catch{return true}},{message:"the server stopped"});
});
