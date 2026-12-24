// What each access level is on Codex (docs/ui-spec/05-requests.md REQUEST-LEVEL-01), the whole way through the real server, from the new UI's
// window and from the classic one, with a stand-in Codex that can turn a setting down.
import test from "node:test";
import assert from "node:assert/strict";
import { clean, codexWorld, until } from "./fixtures/codex-world.mjs";
import { frameIssues } from "../src/ui-protocol/index.mjs";

const world=(t,...given)=>codexWorld(end=>t.after(end),...given),slow={timeout:90_000};
const asked=window=>until(()=>window.asked.find(request=>request.method==="item/tool/requestApproval"&&!request.seen),"the window to be asked").then(request=>{request.seen=true;return request});
const forms=async(w,method)=>(await w.requests(method)).map(({params})=>[params.approvalPolicy,params.sandboxPolicy?.type??params.sandbox,params.approvalsReviewer]);
const steps=[{run:"rg offset",trusted:true},{run:"npm test"},{edit:"parser.js"},{run:"git push",beyond:true},{say:"Done."}],outcomes=turn=>turn.items.filter(item=>item.status).map(item=>item.status);
// A classic window's thread and turn at a level, as that window sends them.
const PRESETS={supervised:["on-request","workspace-write",{type:"workspaceWrite",networkAccess:true}],edits:["on-request","workspace-write",{type:"workspaceWrite",networkAccess:true}],auto:["untrusted","workspace-write",{type:"workspaceWrite",networkAccess:true}]};
async function classicTurn(w,window,level){
  const [approvalPolicy,sandbox,sandboxPolicy]=PRESETS[level],named={approvalPolicy,_trebellPermissionMode:level},{result,error}=await window.rpc("thread/start",{cwd:w.cwd,model:"gpt-6-astra",sandbox,...named});assert.equal(error,undefined);
  const threadId=result.thread.id,meta=await w.api("/api/thread-meta?threadId="+threadId),turn=await window.rpc("turn/start",{threadId,cwd:w.cwd,input:[{type:"text",text:"Fix it"}],sandboxPolicy,...named});assert.equal(turn.error,undefined);
  return {threadId,level:meta.permissionProfile,ended:()=>until(()=>window.got.find(frame=>frame.method==="turn/completed"&&frame.params.threadId===threadId),"the turn's end")};
}

test("REQUEST-LEVEL-01, WIRE-CODEX-02: in Auto Codex's own reviewer answers for the steps that go beyond its sandbox, from both windows, and the person does again in the next level",slow,async t=>{
  const w=await world(t,{steps}),window=await w.open(),first=await w.send(window,w.draft("m-1",w.project,{permissionMode:"auto"})),{threadId}=first,turn=await w.ended(window,first.turnId);
  assert.deepEqual([turn.permissionProfile,outcomes(turn),window.asked.length],["auto",["completed","completed","completed","completed"],0]);
  assert.deepEqual(await forms(w,"thread/start"),[["on-request","workspace-write","auto_review"]]);assert.deepEqual(await forms(w,"turn/start"),[["on-request","workspaceWrite","auto_review"]]);
  assert.equal((await w.requests("turn/start"))[0].params.sandboxPolicy.networkAccess,false,"a push or a download is a step that is judged");
  const next=await w.send(window,w.draft("m-2",{threadId},{permissionMode:"supervised"}));for(const command of ["npm test",undefined,"git push"]){const card=await asked(window);assert.equal(card.params.command,command);window.reply(card.id,{decision:"accept"})}await w.ended(window,next.turnId);
  assert.deepEqual((await forms(w,"turn/start"))[1],["untrusted","workspaceWrite","user"]);
  const classic=await w.classic(),played=await classicTurn(w,classic,"auto");await played.ended();assert.deepEqual([classic.asked.length,played.level],[0,"auto"]);assert.deepEqual((await forms(w,"turn/start"))[2],["on-request","workspaceWrite","auto_review"]);
  assert.equal(JSON.stringify(await w.requests()).includes("_trebell"),false);clean(window,frameIssues);
});

test("REQUEST-LEVEL-01, REQUEST-LEVEL-02: in Auto what Codex still asks the person is theirs, also a routine step, and Trebell's rules decide only for a Codex without a reviewer",slow,async t=>{
  const own={steps:[{run:"npm test",ask:true},{say:"Done."}]},w=await world(t,own),window=await w.open(),first=await w.send(window,w.draft("m-1",w.project,{permissionMode:"auto"})),card=await asked(window);
  assert.equal(card.params.command,"npm test");window.reply(card.id,{decision:"accept"});await w.ended(window,first.turnId);clean(window,frameIssues);
  const plain=await world(t,{noReviewer:true,steps:[{run:"npm test",beyond:true},{run:"git push",beyond:true},{say:"Done."}]}),other=await plain.open(),sent=await plain.send(other,plain.draft("m-1",plain.project,{permissionMode:"auto"})),push=await asked(other);
  assert.equal(push.params.command,"git push","the test ran without a card");other.reply(push.id,{decision:"decline"});assert.deepEqual(outcomes(await plain.ended(other,sent.turnId)),["completed","declined"]);
  assert.deepEqual([await forms(plain,"thread/start"),await forms(plain,"turn/start")],[[["on-request","workspace-write","auto_review"]],[["on-request","workspaceWrite","user"]]]);clean(other,frameIssues);
});

test("REQUEST-LEVEL-01, WIRE-CODEX-02: a Codex that refuses \"untrusted\" is asked again in its read-only sandbox for the new UI, where Supervised still asks before each edit and command and Auto-accept edits before the commands",slow,async t=>{
  const w=await world(t,{noUntrusted:true,steps}),window=await w.open(),first=await w.send(window,w.draft("m-1",w.project)),{threadId}=first,decide=async decision=>{const card=await asked(window);window.reply(card.id,{decision});return card.params};
  assert.equal(first.state,"done",JSON.stringify(first));assert.equal((await decide("accept")).command,"npm test");assert.deepEqual((await decide("accept")).trebellFileChanges.map(file=>file.path),["parser.js"]);assert.equal((await decide("decline")).command,"git push");
  assert.deepEqual(outcomes(await w.ended(window,first.turnId)),["completed","completed","completed","declined"]);
  assert.deepEqual(await forms(w,"thread/start"),[["untrusted","workspace-write","user"],["on-request","read-only","user"]]);assert.deepEqual(await forms(w,"turn/start"),[["on-request","readOnly","user"]],"the app-server is known by then");
  const edits=await w.send(window,w.draft("m-2",{threadId},{permissionMode:"edits"}));assert.deepEqual([(await decide("accept")).command,(await decide("accept")).command],["npm test","git push"]);await w.ended(window,edits.turnId);
  assert.equal((await window.request("trebell/thread/view",{threadId})).thread.providerMeta.permissionProfile,"edits");assert.deepEqual((await forms(w,"turn/start")).length,2);clean(window,frameIssues);
});

test("COMPOSER-ACCESS-01, REQUEST-LEVEL-01: an organization's Codex rules turn off the levels they leave no way for, and Supervised goes on in the sandbox they allow",slow,async t=>{
  const w=await world(t,{requirements:{allowedSandboxModes:["read-only"]},steps:[{run:"npm test"},{say:"Done."}]}),limits=query=>w.api("/api/access-limits?"+query),window=await w.open();
  assert.deepEqual(await limits("harness=codex"),{limits:{auto:"Your organization's Codex rules turn Auto off.",full:"Your organization's Codex rules turn Full access off."}});
  // Another harness has none of Codex's rules, and one that cannot be asked limits nothing.
  for(const query of ["harness=native","harness=grok","harness=codex&profile=gone",""])assert.deepEqual(await limits(query),{limits:{}},query);
  const first=await w.send(window,w.draft("m-1",w.project)),card=await asked(window);assert.equal(card.params.command,"npm test");window.reply(card.id,{decision:"accept"});await w.ended(window,first.turnId);
  assert.deepEqual([await forms(w,"thread/start"),await forms(w,"turn/start")],[[["untrusted","workspace-write","user"],["on-request","read-only","user"]],[["on-request","readOnly","user"]]]);clean(window,frameIssues);
});

test("REQUEST-LEVEL-01, WIRE-CODEX-02: the classic window's thread starts and asks on a Codex that refuses \"untrusted\", or that starts it under another policy, and keeps its own access level",slow,async t=>{
  const w=await world(t,{noUntrusted:true,steps}),classic=await w.classic(),{level,ended}=await classicTurn(w,classic,"supervised");assert.equal(level,"supervised");
  for(const method of ["commandExecution","fileChange","commandExecution"]){const request=await until(()=>classic.asked.find(entry=>entry.method===`item/${method}/requestApproval`&&!entry.seen),"the classic to be asked");request.seen=true;classic.reply(request.id,{decision:"accept"})}
  await ended();assert.deepEqual(await forms(w,"thread/start"),[["untrusted","workspace-write","user"],["on-request","read-only","user"]]);assert.deepEqual(await forms(w,"turn/start"),[["on-request","readOnly","user"]]);
  const quiet=await world(t,{otherPolicy:"on-request",steps:[{say:"Done."}]}),window=await quiet.classic(),played=await classicTurn(quiet,window,"edits");await played.ended();assert.equal(played.level,"edits");
  assert.deepEqual([await forms(quiet,"thread/start"),await forms(quiet,"turn/start")],[[["untrusted","workspace-write","user"]],[["on-request","readOnly","user"]]]);
});

test("REQUEST-LEVEL-01, COMPOSER-ACCESS-01: a message sent into a running Codex turn at another level has the person answer what that turn still asks, from there on",slow,async t=>{
  const w=await world(t,{scripts:{First:[{wait:"go"},{run:"git push",beyond:true},{say:"Done."}]}}),window=await w.open(),first=await w.send(window,w.draft("m-1",w.project,{text:"First",permissionMode:"auto"})),{threadId}=first;
  assert.equal((await w.send(window,w.draft("m-2",{threadId},{text:"Ask me first",followUp:"steer",permissionMode:"supervised"}))).step,"steer");
  assert.deepEqual((await w.requests("turn/settings/update")).map(({params})=>params),[{threadId,turnId:first.turnId,approvalsReviewer:"user"}]);await w.release("go");
  const card=await asked(window);assert.equal(card.params.command,"git push");window.reply(card.id,{decision:"decline"});assert.deepEqual(outcomes(await w.ended(window,first.turnId)),["declined"]);
  assert.equal((await window.request("trebell/thread/view",{threadId})).thread.providerMeta.permissionProfile,"supervised");clean(window,frameIssues);
});
