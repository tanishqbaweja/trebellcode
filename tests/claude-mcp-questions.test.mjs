// An MCP server Claude Code uses can ask the person something in the middle of a call (an MCP elicitation): confirm an action, fill
// in a short form or open a link. Claude Code hands each question no hook of the person's answered to the session, which shows it
// on Trebell's card for MCP requests (onElicitation) instead of leaving the SDK to decline it unseen. A question that only asks to go
// on can be allowed for the rest of the session, which the session remembers itself; one the card cannot show, or nobody answered, is
// dismissed (cancel), so the server may ask another way. A scripted SDK stands in for Claude Code: nothing is started or signed in.
import test from "node:test";
import assert from "node:assert/strict";
import { ClaudeAgentSession } from "../src/claude-agent-session.mjs";
import { claudeResult, scriptedClaudeSdk } from "./fixtures/scripted-claude-sdk.mjs";

// Claude Code's own request for a question (the SDK's ElicitationRequest).
const CONSENT={serverName:"desktop-control",message:"Allow clicking Save in the Export dialog?",mode:"form",requestedSchema:{type:"object",properties:{}}};
const FORM={serverName:"deploy",message:"Which environment?",mode:"form",requestedSchema:{type:"object",required:["target"],properties:{target:{type:"string",enum:["staging","production"]}}}};
const LINK={serverName:"tracker",message:"Sign in to the tracker to go on.",mode:"url",url:"https://tracker.example/connect",elicitationId:"sign-in-1"};

// A session whose card answers with what answer(request) gives; asked lists what the card was asked.
async function claudeSession(answer,{sdk=scriptedClaudeSdk()}={}){
  const asked=[];
  const session=new ClaudeAgentSession({cwd:"/repo",sdk:sdk.sdk,onUpdate:()=>{},onElicitation:async request=>{asked.push(request);return answer(request)}});
  await session.start();await session.prompt([{type:"text",text:"go"}]);
  return {session,asked,calls:sdk.calls,elicit:(request,signal=new AbortController().signal)=>sdk.calls.at(-1).options.onElicitation(request,{signal,requestId:"req-1"})};
}

test("an MCP server's form reaches the card under the server's name, and the person's answer goes back to it",async()=>{
  const {session,asked,elicit}=await claudeSession(()=>({action:"accept",content:{target:"staging"},_meta:null}));
  assert.deepEqual(await elicit(FORM),{action:"accept",content:{target:"staging"}});
  assert.equal(asked.length,1,"the person was asked");
  assert.deepEqual(asked[0].params,{mode:"form",message:"Which environment?",requestedSchema:FORM.requestedSchema});
  assert.equal(asked[0].serverName,"deploy");
  assert.equal(asked[0].sessionGrant,false,"a form to fill in is answered once");
  await session.close();
  // Declined stays declined; anything that is no answer dismisses the question.
  for(const [answer,action] of [[{action:"decline"},"decline"],[{action:"cancel"},"cancel"],[null,"cancel"],[{action:"maybe"},"cancel"]]){
    const run=await claudeSession(()=>answer);
    assert.deepEqual(await run.elicit(FORM),{action},JSON.stringify(answer));
    await run.session.close();
  }
});

test("a question that only asks to go on can be allowed for the rest of the session, in every later process of it",async()=>{
  const answers=[{action:"accept",content:null,_meta:{persist:"session"}},{action:"accept",content:null,_meta:null}];
  const {session,asked,elicit,calls}=await claudeSession(()=>answers.shift());
  assert.deepEqual(await elicit(CONSENT),{action:"accept",content:{}});
  assert.equal(asked[0].sessionGrant,true,"the card offers Allow session");
  assert.deepEqual(asked[0].params,{mode:"form",message:CONSENT.message,requestedSchema:CONSENT.requestedSchema});
  // The same question of the same server is answered without asking, also once a changed setting started Claude Code again.
  assert.deepEqual(await elicit(CONSENT),{action:"accept",content:{}});
  session.setPermissionMode("auto");await session.prompt([{type:"text",text:"again"}]);
  assert.equal(calls.length,2,"a new process");
  assert.deepEqual(await elicit(CONSENT),{action:"accept",content:{}});
  assert.equal(asked.length,1,"asked once");
  // Another question, or the same words from another server, is asked; allowed once, it is asked again the next time.
  assert.deepEqual(await elicit({...CONSENT,message:"Allow closing the Export dialog?"}),{action:"accept",content:{}});
  assert.equal(asked.length,2);
  await elicit({...CONSENT,message:"Allow closing the Export dialog?"});
  assert.equal(asked.length,3,"allowed once is not allowed again");
  await session.close();
  // A form's answer never holds for the session, whatever it asks.
  const form=await claudeSession(()=>({action:"accept",content:{target:"staging"},_meta:{persist:"session"}}));
  await form.elicit(FORM);await form.elicit(FORM);
  assert.equal(form.asked.length,2);
  await form.session.close();
});

test("a link to open goes to the card with its address, and its answer takes no form content",async()=>{
  const {session,asked,elicit}=await claudeSession(()=>({action:"accept",content:null,_meta:null}));
  assert.deepEqual(await elicit(LINK),{action:"accept"});
  assert.deepEqual(asked[0].params,{mode:"url",message:LINK.message,url:LINK.url,elicitationId:"sign-in-1"});
  assert.equal(asked[0].sessionGrant,false);
  await session.close();
});

test("a question the card cannot show, or that Claude Code withdraws, is dismissed, never refused",async()=>{
  const {session,asked,elicit}=await claudeSession(()=>new Promise(()=>{}));
  assert.deepEqual(await elicit({...FORM,mode:"openai/form"}),{action:"cancel"});
  assert.equal(asked.length,0,"nobody is asked what the card cannot show");
  const gone=new AbortController();gone.abort();
  assert.deepEqual(await elicit(FORM,gone.signal),{action:"cancel"});
  assert.equal(asked.length,0);
  // Withdrawn while the card waits: the server gets a dismissal, and the card is told (its signal), so it leaves the window.
  const withdrawn=new AbortController(),waiting=elicit(CONSENT,withdrawn.signal);
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(asked.length,1);assert.equal(asked[0].signal.aborted,false);
  withdrawn.abort();
  assert.deepEqual(await waiting,{action:"cancel"});
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(asked[0].signal.aborted,true,"the card leaves the window with it");
  // Closing the session ends what it waits on too (the SDK aborts every request's signal as its query closes), but that card is the
  // relay's to answer, saying why: its signal is left alone.
  const closing=new AbortController(),held=elicit(FORM,closing.signal);
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(asked.length,2);
  await session.close();closing.abort();
  assert.deepEqual(await held,{action:"cancel"});
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(asked[1].signal.aborted,false);
});

test("without a card to show them, Claude Code is given no handler, and a server's confirmed link ends with a row",async()=>{
  const {sdk,calls}=scriptedClaudeSdk({turn:({message,emit})=>{emit({type:"system",subtype:"elicitation_complete",mcp_server_name:"tracker",elicitation_id:"sign-in-1",uuid:"u-1",session_id:"s"});emit(claudeResult(message))}});
  const updates=[],bare=new ClaudeAgentSession({cwd:"/repo",sdk,onUpdate:({update})=>updates.push(update)});
  await bare.start();await bare.prompt([{type:"text",text:"go"}]);
  assert.equal(Object.prototype.hasOwnProperty.call(calls[0].options,"onElicitation"),false);
  assert.deepEqual(updates.find(update=>update.sessionUpdate==="elicitation_complete"),{sessionUpdate:"elicitation_complete",elicitationId:"sign-in-1"});
  await bare.close();
});
