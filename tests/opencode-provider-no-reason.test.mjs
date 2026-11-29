// OpenCode writes "<none>" as a model provider error's message when it could not read a reason from the provider's reply. Trebell
// showed it as it is ("OpenCode could not get a reply from <model>: <none>"); it now says what the reply's HTTP status and page say.
import test from "node:test";
import assert from "node:assert/strict";
import * as openCode from "../src/opencode-agent-session.mjs";
import { OpenCode2AgentSession } from "../src/opencode2-agent-session.mjs";
import { eventuallyReal, FAKE_OPENCODE1_MODEL, startFakeOpenCode1 } from "./fixtures/fake-opencode1-server.mjs";
import { eventually, fakeOpenCode2Client } from "./fixtures/fake-opencode2-client.mjs";

const GATEWAY_PAGE="<html><head><title> Service\n Unavailable </title></head><body>upstream connect error</body></html>";

test("OpenCode's \"<none>\" reads as the provider reply's HTTP status, with the title of its page as the reason, else as no reason given",()=>{
  // OpenCode 1.x keeps the reply's status and body under data, OpenCode 2 beside the message.
  assert.equal(openCode.openCodeReason("<none>",{name:"APIError",data:{message:"<none>",statusCode:503,responseBody:GATEWAY_PAGE}}),"The model provider cannot be reached right now (HTTP 503): Service Unavailable.");
  assert.equal(openCode.openCodeReason(" <NoNe> ",{type:"provider.unknown",message:" <NoNe> ",status:502,response:{body:"bad gateway"}}),"The model provider cannot be reached right now (HTTP 502).");
  assert.equal(openCode.openCodeReason("<none>",{status:429}),"The model provider is limiting requests right now (HTTP 429).");
  assert.equal(openCode.openCodeReason("<none>",{data:{message:"<none>",responseBody:"<title>Bad gateway</title>"}}),"The request to the model provider failed: Bad gateway");
  assert.equal(openCode.openCodeReason("<none>",{data:{message:"<none>"}}),"The model provider gave no reason for the failure");
  // A page title is text from the reply: credentials in it are hidden, and a long one is cut short.
  assert.equal(openCode.openCodeReason("<none>",{data:{message:"<none>",statusCode:503,responseBody:"<title>https://user:secret@example.com/error</title>"}}),"The model provider cannot be reached right now (HTTP 503): https://[redacted]@example.com/error.");
  assert.equal(openCode.openCodeReason("<none>",{status:500,response:{body:`<title>${"x".repeat(500)}</title>`}}),`The model provider answered with a server error (HTTP 500): ${"x".repeat(200)}.`);
  // A status that is no HTTP status is no status.
  assert.equal(openCode.openCodeReason("<none>",{status:42}),"The model provider gave no reason for the failure");
  // Any other message is the reason as OpenCode gave it.
  assert.equal(openCode.openCodeReason("provider says no",{data:{statusCode:503,responseBody:GATEWAY_PAGE}}),"provider says no");
});

test("an OpenCode 1.x turn whose provider error is \"<none>\" fails saying what the reply's status and page say, and so does a session error and a retry row",async()=>{
  const fake=await startFakeOpenCode1({routes:{"POST /session/ses_main/message":({body,json})=>json(200,{info:{id:"msg_a1",parentID:body?.messageID,role:"assistant",
    error:{name:"APIError",data:{message:"<none>",statusCode:503,isRetryable:false,responseBody:GATEWAY_PAGE}}},parts:[]})}});
  const updates=[],session=new openCode.OpenCodeAgentSession({cwd:"/repo",serverUrl:fake.url,onUpdate:params=>updates.push(params.update)});
  try{
    await session.start({model:FAKE_OPENCODE1_MODEL});
    await eventuallyReal(()=>fake.streams.size>0,{message:"the session did not subscribe to OpenCode's events"});
    await assert.rejects(session.prompt([{type:"text",text:"Fix the parser"}]),{message:"OpenCode could not get a reply from opencode/big-pickle: The model provider cannot be reached right now (HTTP 503): Service Unavailable."});
    // A session error between turns is shown on its own.
    fake.emit({type:"session.error",properties:{sessionID:"ses_main",error:{name:"APIError",data:{message:"<none>",isRetryable:false}}}});
    await eventuallyReal(()=>updates.some(update=>update.sessionUpdate==="runtime_error"));
    assert.deepEqual(updates.filter(update=>update.sessionUpdate==="runtime_error").map(update=>update.message),["The model provider gave no reason for the failure"]);
  }finally{await session.close();await fake.close()}
  // A retry OpenCode 2 schedules carries its error as an object, which OpenCode 1.x's words read too.
  assert.equal(openCode.openCodeRetryNotice({message:{type:"provider.unknown",message:"<none>",status:502},model:"opencode/big-pickle",retry:1,waitMs:3_000}),"The model provider cannot be reached right now (HTTP 502). OpenCode sends the request to opencode/big-pickle again in 3 s, as retry 1.");
});

test("an OpenCode 2 turn whose provider error is \"<none>\" fails saying what the reply's status and page say, and its retry row says so too",async()=>{
  const fake=fakeOpenCode2Client(),updates=[];
  const session=new OpenCode2AgentSession({cwd:"/repo",serverUrl:"http://127.0.0.1:9",loadClient:fake.loadClient,onUpdate:params=>updates.push(params.update)});
  await session.start({});
  try{
    const turn=session.prompt([{type:"text",text:"Hello"}]);
    await eventually(()=>fake.called("session.prompt").length===1);
    const created=Date.now();
    fake.emit({type:"session.retry.scheduled",created,data:{sessionID:"ses_main",assistantMessageID:"msg_a1",attempt:2,at:created+5_000,error:{type:"provider.unknown",message:"<none>",status:504,response:{body:"<title>Gateway Timeout</title>"}}}});
    fake.emit({type:"session.execution.failed",data:{sessionID:"ses_main",error:{type:"provider.unknown",message:"<none>",status:503,response:{body:GATEWAY_PAGE}}}});
    await assert.rejects(turn,{message:"The model provider cannot be reached right now (HTTP 503): Service Unavailable."});
    assert.deepEqual(updates.filter(update=>update.sessionUpdate==="runtime_error").map(update=>update.message),["The model provider cannot be reached right now (HTTP 504): Gateway Timeout. OpenCode sends the request to opencode/big-pickle again in 5 s, as retry 1."]);
  }finally{await session.close()}
});
