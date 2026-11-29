// Full access in a Codex thread: Codex's approval policy "never" also had Codex refuse the prompts an app, an MCP server or Codex's
// browser puts to the person (MCP elicitations) before Trebell saw them, so the browser could not ask to use a new site. Codex now gets
// the granular policy that asks for nothing else and lets those prompts through; Full access answers a call of an app's tool that wants
// approval itself, as "never" ran it, and every other prompt reaches the window's card. The server runs in mock mode with a fake Codex
// app-server (fixtures/codex-gui-fake.mjs).
import test from "node:test";
import assert from "node:assert/strict";
import { CODEX_FULL_ACCESS_APPROVAL_POLICY, codexApprovalPolicyName, isCodexToolCallApproval, withCodexFullAccessPolicy } from "../src/codex-policy-adapter.mjs";
import { startCodexGui, sleep, until } from "./fixtures/codex-gui-fake.mjs";

const GRANULAR={granular:{sandbox_approval:false,rules:false,request_permissions:false,skill_approval:false,mcp_elicitations:true}};
const FULL={approvalPolicy:"never",sandboxPolicy:{type:"dangerFullAccess"}};
const SUPERVISED={approvalPolicy:"on-request",sandboxPolicy:{type:"workspaceWrite",writableRoots:[],networkAccess:true}};
// A call of an app's tool that wants approval, as Codex asks it, and the access prompt of Codex's browser, a form of its own.
const toolCall=(threadId,turnId)=>({threadId,turnId,serverName:"codex_apps",mode:"form",message:"Allow Linear to create an issue?",requestedSchema:{type:"object",properties:{}},_meta:{codex_approval_kind:"mcp_tool_call",tool_name:"create_issue",connector_name:"Linear"}});
const browserAccess=(threadId,turnId)=>({threadId,turnId,serverName:"browser",mode:"form",message:"Allow Codex to use example.com?",requestedSchema:{type:"object",properties:{approval:{type:"string",enum:["once","always"]}},required:["approval"]}});

test("Full access's policy asks for nothing but the prompts, and reads back as Full access",()=>{
  assert.deepEqual(CODEX_FULL_ACCESS_APPROVAL_POLICY,GRANULAR);
  assert.deepEqual(withCodexFullAccessPolicy({id:1,method:"turn/start",params:{threadId:"t",...FULL}}).params,{threadId:"t",approvalPolicy:GRANULAR,sandboxPolicy:{type:"dangerFullAccess"}});
  const supervised={id:2,method:"turn/start",params:{threadId:"t",...SUPERVISED}};
  assert.equal(withCodexFullAccessPolicy(supervised),supervised,"another policy goes as it is");
  assert.equal(withCodexFullAccessPolicy({id:3,method:"thread/list",params:{}}).params.approvalPolicy,undefined);
  assert.equal(codexApprovalPolicyName(GRANULAR),"never");
  assert.equal(codexApprovalPolicyName({granular:{...GRANULAR.granular,sandbox_approval:true}}),"on-request","a granular policy that asks for more asks as on-request does");
  for(const named of ["never","on-request","untrusted",undefined])assert.equal(codexApprovalPolicyName(named),named);
  assert.equal(isCodexToolCallApproval({id:4,method:"mcpServer/elicitation/request",params:toolCall("t","u")}),true);
  assert.equal(isCodexToolCallApproval({id:5,method:"mcpServer/elicitation/request",params:browserAccess("t","u")}),false);
});

test("a Codex thread in Full access starts and runs its turns with the policy that lets prompts through, and keeps its access level",async()=>{
  const fixture=await startCodexGui("trebell-full-access-policy-"),{upstream}=fixture,threadId="full-access-thread";
  try{
    await fixture.thread(threadId);
    const window=await fixture.window();await window.request("initialize",{clientInfo:{name:"full-access-policy"}});
    await window.request("thread/start",{cwd:fixture.home,approvalPolicy:"never",sandbox:"danger-full-access",ephemeral:false});
    assert.deepEqual(upstream.calls("thread/start")[0].params.approvalPolicy,GRANULAR,"thread/start");
    await window.request("turn/start",{threadId,input:[],...FULL});
    assert.deepEqual(upstream.calls("turn/start")[0].params.approvalPolicy,GRANULAR,"turn/start");
    const meta=await fetch(fixture.gui.url+"/api/thread-meta?threadId="+threadId).then(response=>response.json());
    assert.equal(meta.permissionProfile,"full","the thread's access level is Full access");
    await window.request("turn/start",{threadId,input:[],...SUPERVISED});
    assert.equal(upstream.calls("turn/start")[1].params.approvalPolicy,"on-request","another access level goes as it is");
  }finally{await fixture.close()}
});

test("in Full access an app's tool call is allowed once without a card, while the browser's access prompt reaches the window",async()=>{
  const fixture=await startCodexGui("trebell-full-access-prompts-"),{upstream}=fixture,threadId="full-prompts-thread",otherId="supervised-thread";
  try{
    await fixture.thread(threadId);await fixture.thread(otherId);
    const window=await fixture.window();await window.request("initialize",{clientInfo:{name:"full-access-prompts"}});
    await window.request("turn/start",{threadId,input:[],...FULL});await window.request("turn/start",{threadId:otherId,input:[],...SUPERVISED});
    const asked=()=>window.requests("mcpServer/elicitation/request");
    const call=upstream.ask("mcpServer/elicitation/request",toolCall(threadId,"turn-1"));
    assert.ok(await until(()=>call.answers().length===1),"Trebell answers the tool call's approval");
    assert.deepEqual(call.answers()[0].result,{action:"accept",content:null,_meta:null},"allowed once");
    upstream.notify("serverRequest/resolved",{threadId,requestId:call.id});
    const resolved=(await fixture.traces(threadId)).filter(item=>item.name==="permission.resolved");
    assert.equal(resolved.length,1);assert.equal(resolved[0].status,"accept");assert.equal(resolved[0].data.kind,"mcpToolCall");
    // The browser's access prompt is the person's: the window gets it, and its answer goes back to Codex as the person gave it.
    const access=upstream.ask("mcpServer/elicitation/request",browserAccess(threadId,"turn-1"));
    assert.ok(await until(()=>asked().length===1),"the access prompt reaches the window");
    assert.equal(asked()[0].params.message,"Allow Codex to use example.com?");
    window.answer(asked()[0],{action:"accept",content:{approval:"once"},_meta:null});
    assert.ok(await until(()=>access.answers().length===1));assert.deepEqual(access.answers()[0].result,{action:"accept",content:{approval:"once"},_meta:null});
    // Outside Full access the tool call asks the person, as before.
    upstream.ask("mcpServer/elicitation/request",toolCall(otherId,"turn-2"));
    assert.ok(await until(()=>asked().length===2),"a Supervised thread's tool call reaches the window");
    await sleep(100);assert.equal(asked().length,2,"the Full access tool call never reached the window");
  }finally{await fixture.close()}
});

// A sub-agent Codex spawns (spawn_agent) runs in a thread of its own, which Trebell recorded with no access level, so its prompts were
// answered as a Supervised thread's: in Full access a call of an app's tool it made showed a card, where "never" had run it unasked.
// A thread with no access level of its own is answered by the one of the thread that spawned it, a sub-agent's sub-agent's too.
test("a Codex sub-agent's app tool call is answered by the access level of the thread that spawned it",async()=>{
  const fixture=await startCodexGui("trebell-full-access-subagent-"),{upstream}=fixture;
  try{
    await fixture.thread("full-parent");await fixture.thread("supervised-parent");
    const window=await fixture.window();await window.request("initialize",{clientInfo:{name:"full-access-subagent"}});
    await window.request("turn/start",{threadId:"full-parent",input:[],...FULL});await window.request("turn/start",{threadId:"supervised-parent",input:[],...SUPERVISED});
    // Codex says each sub-agent's thread has started, naming the thread that spawned it.
    const subAgent=(id,parentThreadId)=>({id,parentThreadId,cwd:fixture.home,source:{subAgent:{thread_spawn:{parent_thread_id:parentThreadId,depth:1}}},agentNickname:"Helper",agentRole:"worker",name:null,preview:"",ephemeral:false,createdAt:1,updatedAt:1,status:{type:"active",activeFlags:[]},turns:[]});
    for(const [id,parent] of [["full-child","full-parent"],["full-grandchild","full-child"],["supervised-child","supervised-parent"]])upstream.notify("thread/started",{thread:subAgent(id,parent)});
    assert.ok(await until(()=>window.notifications("thread/started").length===3),"the window hears of the three");
    const asked=()=>window.requests("mcpServer/elicitation/request");
    for(const threadId of ["full-child","full-grandchild"]){
      const call=upstream.ask("mcpServer/elicitation/request",toolCall(threadId,threadId+"-turn"));
      assert.ok(await until(()=>call.answers().length===1),"Trebell answers the tool call of "+threadId);
      assert.deepEqual(call.answers()[0].result,{action:"accept",content:null,_meta:null},"allowed once, as in its parent");
    }
    // A Supervised thread's sub-agent asks the person, as its parent would, and so does the browser's access prompt in Full access.
    upstream.ask("mcpServer/elicitation/request",toolCall("supervised-child","supervised-turn"));
    assert.ok(await until(()=>asked().length===1),"the Supervised sub-agent's tool call reaches the window");
    assert.equal(asked()[0].params.threadId,"supervised-child");
    upstream.ask("mcpServer/elicitation/request",browserAccess("full-child","full-child-turn"));
    assert.ok(await until(()=>asked().length===2),"the Full access sub-agent's browser prompt reaches the window");
    await sleep(100);assert.deepEqual(asked().map(request=>request.params.threadId),["supervised-child","full-child"],"no Full access tool call reached the window");
  }finally{await fixture.close()}
});
