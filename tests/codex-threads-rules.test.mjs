// What a Codex turn of the new UI may do and is given (docs/ui-spec/15-wire.md WIRE-CODEX-02, WIRE-CODEX-03), the whole way through the real server
// with a stand-in Codex (fixtures/codex-world.mjs): the person's levels, Trebell's own tools, documents, accounts, and a Codex that refuses.
import test from "node:test";
import assert from "node:assert/strict";
import { copyFile, mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { clean, codexWorld, texts, until } from "./fixtures/codex-world.mjs";
import { frameIssues } from "../src/ui-protocol/index.mjs";

const world=(t,...given)=>codexWorld(end=>t.after(end),...given),slow={timeout:90_000};
const asked=(window,method="item/tool/requestApproval")=>until(()=>window.asked.find(request=>request.method===method&&!request.seen),"the window to be asked "+method).then(request=>{request.seen=true;return request});

test("WIRE-CODEX-02, LEDGER-REQ-19, LEDGER-REQ-20: Allow session covers the thread's next commands, and its next edits once given for one, while a command that wants the network still asks",slow,async t=>{
  const edit=path=>({edit:path,ask:true}),network={request:"item/commandExecution/requestApproval",params:{command:"npm view left-pad",cwd:"/",networkApprovalContext:{host:"registry.npmjs.org",protocol:"https"}}};
  const w=await world(t,{steps:[{run:"make",ask:true,output:"ok\n"},{run:"make test",ask:true,output:"ok\n"},network,edit("a.js"),edit("b.js"),{say:"Done."}]}),window=await w.open(),sent=await w.send(window,w.draft("m-1",w.project));
  const first=await asked(window);assert.equal(first.params.command,"make");window.reply(first.id,{decision:"acceptForSession"});
  const wants=await asked(window);assert.equal(wants.params.networkApprovalContext.host,"registry.npmjs.org");assert.equal(wants.params.trebellSessionScope,undefined,"a yes for the session is not offered for it");window.reply(wants.id,{decision:"decline"});
  const change=await asked(window);assert.deepEqual([change.params.toolCall.kind,change.params.trebellSessionScope],["edit","fileChange"]);assert.ok(change.params.trebellFileChanges[0].path.endsWith("a.js"));window.reply(change.id,{decision:"acceptForSession"});
  const turn=await w.ended(window,sent.turnId);assert.deepEqual(turn.items.filter(item=>item.status).map(item=>item.status),["completed","completed","completed","completed"]);
  assert.equal(window.asked.length,3);assert.deepEqual((await w.answers()).map(answer=>answer.result.decision),["acceptForSession","acceptForSession","decline","acceptForSession","acceptForSession"]);clean(window,frameIssues);
});

test("WIRE-CODEX-02, LEDGER-REQ-21: in Full access an app's tool runs without a card, and a page that asks for the browser still shows its own",slow,async t=>{
  const form=(serverName,message,more)=>({request:"mcpServer/elicitation/request",params:{serverName,mode:"form",message,...more},then:serverName+" "});
  const w=await world(t,{steps:[form("codex_apps","Allow Linear to create an issue?",{requestedSchema:{type:"object",properties:{}},_meta:{codex_approval_kind:"mcp_tool_call",connector_name:"Linear",tool_name:"create_issue"}}),
    form("browser","Allow Codex to use example.com?",{requestedSchema:{type:"object",properties:{approval:{type:"string",enum:["once","always"]}},required:["approval"]},_meta:null})]});
  const window=await w.open(),sent=await w.send(window,w.draft("m-1",w.project,{permissionMode:"full"})),card=await asked(window,"mcpServer/elicitation/request");
  assert.equal(card.params.message,"Allow Codex to use example.com?");window.reply(card.id,{action:"accept",content:{approval:"once"}});await w.ended(window,sent.turnId);
  assert.equal(window.asked.length,1);assert.deepEqual((await w.answers()).map(answer=>[answer.params.serverName,answer.result.action,answer.result.content]),[["codex_apps","accept",null],["browser","accept",{approval:"once"}]]);clean(window,frameIssues);
});

test("WIRE-CODEX-02, LEDGER-REQ-36, LEDGER-REQ-60, LEDGER-REQ-63: an app that wants to know it is the person gets Codex's signed proof once they confirm, and none for a no or a check that failed, and Codex is told as the connection starts that it can ask",slow,async t=>{
  const check=(challenge,then)=>({request:"mcpServer/elicitation/request",params:{serverName:"bank",mode:"openai/userVerification",challenge,title:"Pay 10",description:"To Bob"},then});
  const w=await world(t,{steps:[check("one","First "),check("two","Second ")],scripts:{Again:[check("three","Third ")]}}),window=await w.open(),sent=await w.send(window,w.draft("m-1",w.project)),{threadId}=sent;
  const first=await asked(window);assert.deepEqual([first.params.trebellTitle,first.params.reason,first.params.approvalOptions.map(option=>option.label)],["Pay 10","To Bob",["Cancel","Confirm on this device"]]);
  assert.equal((await w.requests("userVerification/verify")).length,0,"nothing is signed before the person confirms");window.reply(first.id,{decision:"accept"});window.reply((await asked(window)).id,{decision:"decline"});
  assert.deepEqual(texts(await w.ended(window,sent.turnId)).map(([,words])=>words),['First {"action":"accept","content":{"credentialId":"device-key","signature":"signed"},"_meta":null}','Second {"action":"cancel","content":null,"_meta":null}']);
  assert.deepEqual((await w.requests("userVerification/verify")).map(({params})=>params),[{challenge:"one",title:"Pay 10",description:"To Bob"}]);
  const capable=(await w.requests("initialize")).filter(({params})=>params.capabilities?.mcpServerOpenaiFormElicitation===true);assert.ok(capable.length>0);
  // A device that gives no proof gives no yes either.
  await w.script({noProof:"The device check was closed",steps:[check("four","Fourth ")]});await w.restart();const again=await w.open(),next=await w.send(again,w.draft("m-2",{threadId}));again.reply((await asked(again)).id,{decision:"accept"});
  assert.deepEqual(texts(await w.ended(again,next.turnId)).map(([,words])=>words),['Fourth {"action":"cancel","content":null,"_meta":null}']);clean(again,frameIssues);
});

test("WIRE-CODEX-03, LEDGER-CONV-107: Codex is given Trebell's repository tools, and Trebell answers them from the project itself, with no window asked",slow,async t=>{
  const w=await world(t,{steps:[{request:"item/tool/call",params:{callId:"call-1",namespace:"trebell_repo",tool:"read_source",arguments:{path:"parser.js"}},then:"Read "}]}),window=await w.open(),sent=await w.send(window,w.draft("m-1",w.project)),turn=await w.ended(window,sent.turnId);
  const [{params}]=await w.requests("thread/start");assert.ok(params.dynamicTools.some(space=>space.name==="trebell_repo"&&space.tools.some(tool=>tool.name==="read_source")));
  assert.match(texts(turn)[0][1],/^Read .*export const offset=1;.*"success":true/);assert.deepEqual(window.asked,[]);clean(window,frameIssues);
});

test("COMPOSER-ATTACH-01, LEDGER-COMP-72, LEDGER-COMP-73: a document goes to Codex by the line that names it and the file its text was put in, read once for the send, also when it is sent from the queue into the running turn, and shows by its name",slow,async t=>{
  const w=await world(t,{scripts:{Long:[{say:"Working.",phase:"commentary"},{wait:"go"},{say:"Done."}]}}),window=await w.open();
  const file=async name=>{const path=join(w.cwd,name);await copyFile(fileURLToPath(new URL("./fixtures/documents/report.docx",import.meta.url)),path);return {path,name,mime:"",size:1}};
  const report=await file("report.docx"),sent=await w.send(window,w.draft("m-1",w.project,{text:"Read it",attachments:[report]})),{threadId}=sent,shown=turn=>turn.items.filter(item=>item.type==="userMessage").map(item=>item.content);
  const line=(words,path,name)=>new RegExp(`^${words}\\n\\n\\[File attachment "${name}" at (.+), readable as text at (.+)\\]$`);
  const told=(await w.requests("turn/start"))[0].params.input[0].text,[,path,text]=line("Read it",report.path,"report.docx").exec(told)||[];assert.equal(path,report.path,told);assert.ok((await readFile(text,"utf8")).trim().length>20);
  assert.deepEqual(shown(await w.ended(window,sent.turnId)),[[{type:"text",text:"Read it"},{type:"mention",path:report.path,name:"report.docx"}]]);
  const long=await w.send(window,w.draft("m-2",{threadId},{text:"Long work"}));await window.waitFor(frame=>frame.method==="item/agentMessage/delta"&&frame.params.turnId===long.turnId);
  const plan=await file("plan.docx");await w.send(window,w.draft("m-3",{threadId},{text:"And this",attachments:[plan],followUp:"queue"}));
  const {data:[row]}=await window.request("thread/queue/list",{threadId});await window.request("thread/queue/delete",{threadId,queuedSubmissionId:row.id,forSteer:true});await window.request("turn/steer",{threadId,expectedTurnId:long.turnId,fromQueuedSubmissionId:row.id});
  const steered=(await w.requests("turn/steer"))[0].params.input[0].text,[,planPath,planText]=line("And this",plan.path,"plan.docx").exec(steered)||[];assert.equal(planPath,plan.path,steered);assert.ok((await readFile(planText,"utf8")).trim().length>20);
  await w.release("go");assert.deepEqual(shown(await w.ended(window,long.turnId)).at(-1),[{type:"text",text:"And this"},{type:"mention",path:plan.path,name:"plan.docx"}]);
});

test("COMPOSER-HARNESS-03, LEDGER-COMP-91: a Codex thread goes on in another account that shares its Codex home, whose next message runs in that account's own, and is refused while a turn runs or for a home of another",slow,async t=>{
  const w=await world(t,{scripts:{Long:[{say:"Working.",phase:"commentary"},{wait:"go"},{say:"Done."}]}}),shared=join(w.root,"codex-home"),work=join(w.root,"codex-work"),window=await w.open();
  await w.api("/api/settings",{agentRuntimeInstances:[{id:"codex-default",kind:"codex",displayName:"Codex",enabled:true},{id:"codex-work",kind:"codex",displayName:"Work",enabled:true,homePath:shared,shadowHomePath:work},{id:"codex-other",kind:"codex",displayName:"Other",enabled:true,homePath:join(w.root,"codex-other")}]});
  const sent=await w.send(window,w.draft("m-1",w.project,{text:"Long work"})),{threadId}=sent,set=instanceId=>window.request("thread/runtimeInstance/set",{threadId,instanceId});await window.waitFor(frame=>frame.method==="item/agentMessage/delta");
  await assert.rejects(set("codex-work"),/Stop the running turn/);await w.release("go");await w.ended(window,sent.turnId);await assert.rejects(set("codex-other"),/different CODEX_HOME/);
  assert.equal((await set("codex-work")).thread.runtimeInstanceId,"codex-work");const next=await w.send(window,w.draft("m-2",{threadId}));assert.equal(next.state,"done",JSON.stringify(next));await w.ended(window,next.turnId);
  assert.deepEqual((await w.requests("turn/start")).map(entry=>entry.home===work),[false,true]);assert.equal((await window.request("trebell/thread/view",{threadId})).thread.runtimeInstanceId,"codex-work");
});

test("WIRE-CODEX-03, LEDGER-THREAD-46: a Codex that cannot list its sections says so and leaves the thread where it was, and one that cannot list its modes still takes Plan",slow,async t=>{
  const w=await world(t,{sectionsFail:"the section store is locked",modesFail:"modes are unavailable"}),window=await w.open(),sent=await w.send(window,w.draft("m-1",w.project,{collaborationMode:"plan"})),{threadId}=sent;assert.equal(sent.state,"done",JSON.stringify(sent));await w.ended(window,sent.turnId);
  assert.equal((await w.requests("turn/start"))[0].params.collaborationMode.mode,"plan");
  const pin=()=>window.request("thread/section/move",{threadId,sectionId:"Pinned",beforeThreadId:null});await assert.rejects(pin(),/section store is locked/);assert.equal((await window.request("trebell/thread/view",{threadId})).thread.section,null);
});

test("CONV-TEXT-03, LEDGER-CONV-262: a chart a Codex thread names by its file is found in the home of the profile that made it, whichever harness the app has active, and only for its own thread",slow,async t=>{
  const w=await world(t,{}),work=join(w.root,"codex-work"),made=join(work,"visualizations","2026","12","thread-7");await mkdir(made,{recursive:true});await writeFile(join(made,"sales.html"),"<p>Sales</p>");
  await w.api("/api/settings",{agentRuntimeInstances:[{id:"codex-default",kind:"codex",displayName:"Codex",enabled:true},{id:"codex-work",kind:"codex",displayName:"Work",enabled:true,homePath:join(w.root,"codex-home"),shadowHomePath:work}]});
  const chart=threadId=>fetch(`${w.url()}/api/visualization?${new URLSearchParams({root:w.cwd,file:"sales.html",threadId})}`);
  const found=await chart("thread-7");assert.equal(found.status,200,await found.clone().text());assert.match(await found.text(),/<p>Sales<\/p>/);assert.equal((await chart("thread-8")).status,404);
});
