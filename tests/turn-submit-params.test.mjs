// The thread/start and turn/start the server's submit sends (docs/ui-spec/15-wire.md WIRE-SUBMIT-01 a): for the input table the classic
// window was recorded with (ui/e2e/thread-start-params.spec.js and ui/e2e/turn-start-params.spec.js, kept in tests/goldens/thread-start/
// and tests/goldens/turn-start/), each of Trebell Native's rows submitted by a window of the new UI must make the relay send exactly the
// parameters the classic window sent, keys in the same order: in a project and a General chat, at every access level, with Thinking and
// Speed picked, with files, with the tools its task selects (the desktop window's browser and computer among them), and in the thread
// the row before it started. The relay is the real one with Trebell Native's provider scripted (ui/e2e/relay-history-harness.js), whose
// submit services are given what the classic window was given (the model catalog and the context packet the golden keeps), and what
// the relay was asked is read from its journal. A project's recipe is M4's (the submit carries none in M1), so its row is not sent.
// What differs from run to run is put back as the goldens' placeholders, as the recording does: the run's folders as <repo> and
// <general>, the folder of saved attachments as <attachments>, each saved file's time and id as <stamp>, and the thread as <thread>.
import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join, sep } from "node:path";
import { startRelayHarness } from "../ui/e2e/relay-history-harness.js";
import { nextHello, openWindow, submissionEnd, submitOf } from "./fixtures/next-window.mjs";

const THREAD_GOLDENS=new URL("./goldens/thread-start/",import.meta.url),TURN_GOLDENS=new URL("./goldens/turn-start/",import.meta.url);
const REPLY="The turn answered.";
// The files the recording attached (turn-start-params.spec.js FILES), saved as the GUI server saves an upload.
const FILES={
  "shot.png":{mime:"image/png",bytes:Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==","base64")},
  "voice.wav":{mime:"audio/wav",bytes:Buffer.from("RIFF a short spoken memo")},
  "notes.txt":{mime:"text/plain",bytes:Buffer.from("Notes on the release.\n")},
};

// What differs from run to run, put back as its placeholder wherever it is in a text (start-params-recording.js placeholders).
function placeholders(value,places){
  if(typeof value==="string")return places.reduce((text,[path,name])=>text.split(path).join(name),value).replace(/\d{10,}-[0-9a-f]{8}-(?=.)/g,"<stamp>-");
  if(Array.isArray(value))return value.map(item=>placeholders(item,places));
  if(value&&typeof value==="object")return Object.fromEntries(Object.entries(value).map(([key,item])=>[key,placeholders(item,places)]));
  return value;
}

// The relay with Trebell Native answering every turn with REPLY, its submit services as the classic window was answered (catalog: the
// model catalog's rows; contextPacket: the packet every send of a project got, or the fixture's skipped one), its journal keeping what
// each window, and the submit, asked of it; and a window of the new UI open on it.
async function submitting(t,{catalog=null,contextPacket=null}={}){
  const asked=[];
  const journal={record(){},recordProtocol(entry){if(entry.direction==="client")asked.push({method:entry.method,params:entry.params})}};
  const harness=await startRelayHarness({replies:Array.from({length:120},()=>({text:REPLY})),journal,submit:{
    ...(catalog?{models:async()=>({models:catalog.map(row=>row.id),metadata:{provider:"agentrouter",models:catalog}})}:{}),
    ...(contextPacket?{contextPacket:async()=>contextPacket}:{}),
  }});
  const window=await openWindow(harness.wsUrl,nextHello());
  t.after(async()=>{await window.close();await harness.close()});
  assert.ok(window.hello.features.includes("submit"),"the relay takes the submit: "+JSON.stringify(window.hello));
  const attachments=join(harness.root,"home","attachments"),general=join(harness.root,"general");
  const places=[[attachments+sep,"<attachments>/"],[general,"<general>"],[harness.repo,"<repo>"]];
  // Saves the row's files as an upload is saved, and gives them as the draft holds them.
  async function saved(names=[]){
    await mkdir(attachments,{recursive:true});
    return Promise.all(names.map(async name=>{const path=join(attachments,`${Date.now()}-${randomUUID().slice(0,8)}-${name}`);await writeFile(path,FILES[name].bytes);return {path,name,mime:FILES[name].mime,size:FILES[name].bytes.length}}));
  }
  // Submits the row as the new UI's composer sends it: to a new thread where the row starts one, else to the thread the row before
  // started. Waits for the submission's turn to end, so nothing of one row reaches the next, and gives what the relay was asked for it.
  async function submitRow(row,previousThreadId){
    const from=asked.length,clientMessageId="c-"+randomUUID();
    const target=row.followUp?{threadId:previousThreadId}:row.where==="general"?{general:true}:{project:{path:harness.repo,environmentId:null}};
    const params=submitOf({clientMessageId,target,text:row.taskText,attachments:await saved(row.files),model:row.model,provider:row.provider,permissionMode:row.permissionMode,desktopTools:row.desktop,thinking:row.picks?.effort??null,speed:row.picks?.tier??null});
    const {submissionId}=await window.request("trebell/turn/submit",params);
    const end=await submissionEnd(window,submissionId);
    assert.equal(end.method,"trebell/submission/phase",`${row.name}: the submission starts its turn: ${JSON.stringify(end.params)}`);
    const turnId=end.params.turnId,threadId=end.params.threadId;
    await window.waitFor(frame=>frame.method==="turn/completed"&&frame.params?.turn?.id===turnId);
    const mine=asked.slice(from),starts=method=>mine.filter(request=>request.method===method).map(request=>request.params);
    assert.equal(starts("turn/start").length,1,`${row.name}: one turn/start`);
    assert.equal(starts("thread/start").length,row.followUp?0:1,`${row.name}: ${row.followUp?"no new thread":"one new thread"}`);
    assert.equal(starts("turn/start")[0].threadId,threadId,`${row.name}: turn/start names the submission's thread`);
    if(row.followUp)assert.equal(threadId,previousThreadId,`${row.name}: the message went to the thread the row before started`);
    const shown=params=>placeholders({...params,...(params.threadId?{threadId:"<thread>"}:{})},places);
    return {threadId,threadStart:row.followUp?null:shown(starts("thread/start")[0]),turnStart:shown(starts("turn/start")[0])};
  }
  return {submitRow};
}
const golden=async(goldens,name)=>JSON.parse(await readFile(new URL(name+".json",goldens),"utf8"));
const sameParams=(params,expected,name)=>{assert.deepEqual(params,expected,name);assert.equal(JSON.stringify(params),JSON.stringify(expected),`${name}: the keys go in the order the classic window sends them`)};

for(const name of ["native-hosted","native-desktop"]){
  test(`each row of tests/goldens/thread-start/${name}.json submitted makes the relay send the thread/start the classic window sent`,{timeout:180_000},async t=>{
    const {rows}=await golden(THREAD_GOLDENS,name),relay=await submitting(t);
    assert.ok(rows.length>0);
    for(const row of rows){const {threadStart}=await relay.submitRow(row,null);sameParams(threadStart,row.params,row.name)}
  });
  test(`each Native row of tests/goldens/turn-start/${name}.json submitted makes the relay send the turn/start the classic window sent`,{timeout:180_000},async t=>{
    const {window,rows}=await golden(TURN_GOLDENS,name),relay=await submitting(t,{catalog:window.catalog,contextPacket:window.contextPacket});
    const sent=rows.filter(row=>!row.recipe);
    assert.ok(sent.length>0);assert.deepEqual(rows.filter(row=>row.recipe).map(row=>row.name),name==="native-hosted"?["native project auto recipe"]:[],"only the recipe's row, M4's, is not sent");
    let previous=null;
    for(const row of sent){const {threadId,turnStart}=await relay.submitRow(row,previous);previous=threadId;sameParams(turnStart,row.params,row.name)}
  });
}
