import test from "node:test";
import assert from "node:assert/strict";
import { codexApprovalResponse, createCodexRequestForms, resolveCodexApprovalByPolicy, withCodexAuto, withCodexReviewer, withCodexSupervision } from "../src/codex-policy-adapter.mjs";

test("Codex policy adapter keeps supervised approvals interactive",()=>{
  const request={id:1,method:"item/commandExecution/requestApproval",params:{threadId:"t",command:"npm test"}};
  const resolved=resolveCodexApprovalByPolicy(request,{profile:"supervised",workspace:"/repo"});
  assert.equal(resolved.handled,false);assert.equal(resolved.policy.decision,"CONFIRM");
});

test("REQUEST-LEVEL-01, WIRE-CODEX-02: Supervised and Auto-accept edits tell Codex to ask before each edit and command, and no other level is changed",()=>{
  const turn=(approvalPolicy,type="workspaceWrite")=>({id:1,method:"turn/start",params:{threadId:"t",approvalPolicy,sandboxPolicy:{type}}}),supervised=turn("on-request");
  assert.deepEqual(withCodexSupervision(supervised,"supervised").params,{threadId:"t",approvalPolicy:"untrusted",sandboxPolicy:{type:"workspaceWrite"},_trebellPermissionMode:"supervised"});
  assert.equal(supervised.params.approvalPolicy,"on-request");
  assert.deepEqual(withCodexSupervision(supervised,"edits").params,{threadId:"t",approvalPolicy:"untrusted",sandboxPolicy:{type:"workspaceWrite"},_trebellPermissionMode:"edits"});
  // Trebell then allows the edits of the project's files, and nothing else.
  const at={profile:"edits",workspace:"/repo"},command={id:4,method:"item/commandExecution/requestApproval",params:{threadId:"t",command:"npm test",cwd:"/repo"}},change=files=>resolveCodexApprovalByPolicy({id:5,method:"item/fileChange/requestApproval",params:{threadId:"t",itemId:"i"}},{...at,files}).policy.decision;
  assert.equal(resolveCodexApprovalByPolicy(command,at).handled,false);
  assert.deepEqual([change([{path:"/repo/a.js"},{path:"/repo/b.js",movePath:"/repo/c.js"}]),change([]),change([{path:"/repo/.git/config"}]),change([{path:"/repo/a.js",movePath:"/other/a.js"}])],["ALLOW","CONFIRM","CONFIRM","REJECT"]);
  for(const [message,level] of [[turn("untrusted"),"auto"],[turn("on-request","readOnly"),"read-only"],[turn("never","dangerFullAccess"),"full"],[{id:2,method:"thread/list",params:{}},"supervised"],[{id:3,method:"thread/list"},"supervised"]])
    assert.equal(withCodexSupervision(message,level),message,level);
});

test("REQUEST-LEVEL-01: each request that sets how Codex's turns run names Codex's own reviewer in Auto and the person in every other level, unless it names a reviewer itself",()=>{
  for(const method of ["thread/start","thread/resume","thread/fork","turn/start"]){
    const plain={id:1,method,params:{threadId:"t"}},named={id:2,method,params:{threadId:"t",approvalsReviewer:"auto_review"}};
    for(const level of [undefined,"read-only","supervised","edits","full"])assert.deepEqual(withCodexReviewer(plain,level),{...plain,params:{threadId:"t",approvalsReviewer:"user"}},method);
    assert.deepEqual(withCodexReviewer(plain,"auto"),{...plain,params:{threadId:"t",approvalsReviewer:"auto_review"}},method);assert.equal(withCodexReviewer(named,"supervised"),named,method);
  }
  for(const other of [{id:3,method:"thread/list",params:{}},{id:4,result:{}},{method:"initialized"}])assert.equal(withCodexReviewer(other),other);
});

test("REQUEST-LEVEL-01: in Auto Codex works in its sandbox without the network and asks for what goes beyond it",()=>{
  const turn={id:1,method:"turn/start",params:{threadId:"t",approvalPolicy:"untrusted",sandboxPolicy:{type:"workspaceWrite",writableRoots:["/repo"],networkAccess:true}}},start={id:2,method:"thread/start",params:{approvalPolicy:"untrusted",sandbox:"workspace-write"}};
  assert.deepEqual(withCodexAuto(turn,"auto").params,{threadId:"t",approvalPolicy:"on-request",sandboxPolicy:{type:"workspaceWrite",writableRoots:["/repo"],networkAccess:false},_trebellPermissionMode:"auto"});
  assert.deepEqual(withCodexAuto(start,"auto").params,{approvalPolicy:"on-request",sandbox:"workspace-write",_trebellPermissionMode:"auto"});
  for(const [message,level] of [[turn,"supervised"],[{...turn,params:{...turn.params,approvalPolicy:"never"}},"auto"],[{id:3,method:"thread/list",params:{}},"auto"],[{id:4,method:"initialized"},"auto"]])assert.equal(withCodexAuto(message,level),message);
});

test("REQUEST-LEVEL-01, WIRE-CODEX-02: a Codex that takes no \"untrusted\" is asked again to ask in its read-only sandbox, and gets that form from then on, while no other request or server is changed",()=>{
  const forms=createCodexRequestForms(),at={targetUrl:"ws://one"},other={targetUrl:"ws://two"},error={error:{code:-32600,message:"unknown variant `untrusted`"}};
  const start={id:1,method:"thread/start",params:{cwd:"/repo",approvalPolicy:"untrusted",sandbox:"workspace-write"}},turn={id:2,method:"turn/start",params:{threadId:"t",approvalPolicy:"untrusted",sandboxPolicy:{type:"workspaceWrite",networkAccess:true}}};
  assert.equal(forms.forTarget(turn,at),turn);assert.equal(forms.again(start,{error:{message:"No such model"}},at),null);assert.equal(forms.again({...start,params:{approvalPolicy:"on-request"}},error,at),null);
  assert.deepEqual(forms.again(start,error,at),{...start,params:{cwd:"/repo",approvalPolicy:"on-request",sandbox:"read-only"}});
  assert.deepEqual(forms.forTarget(turn,at).params,{threadId:"t",approvalPolicy:"on-request",sandboxPolicy:{type:"readOnly"}});assert.equal(forms.forTarget(turn,other),turn);
  // A thread that starts under another policy than the one asked for says the same, without an error.
  assert.equal(forms.again(start,{result:{thread:{},approvalPolicy:"untrusted"}},other),null);assert.equal(forms.forTarget(turn,other),turn);
  // A refusal that names the setting in words of its own is one too, as an organization's rules give it. One about something else is not.
  for(const [at,message] of ["invalid value for `approval_policy`: `UnlessTrusted` is not in the allowed set","invalid value for `sandbox_mode`: `WorkspaceWrite` is not in the allowed set"].entries()){const ruled={targetUrl:`ws://ruled-${at}`},next=forms.again(turn,{error:{code:-32600,message}},ruled);assert.deepEqual([next.params.approvalPolicy,next.params.sandboxPolicy],["on-request",{type:"readOnly"}]);assert.equal(forms.again(next,{error:{code:-32600,message}},ruled),null)}
  assert.equal(forms.again(turn,{error:{code:-32000,message:"The usage limit has been reached"}},other),null);assert.equal(forms.forTarget(turn,other),turn);
  assert.equal(forms.again(start,{result:{thread:{},approvalPolicy:"on-request"}},other),null);assert.equal(forms.forTarget(turn,other).params.approvalPolicy,"on-request");
});

test("REQUEST-LEVEL-01: a Codex without a reviewer of its own is told that the person answers, and Trebell knows that its rules decide in Auto",()=>{
  const forms=createCodexRequestForms(),start={id:1,method:"thread/start",params:{approvalPolicy:"on-request",approvalsReviewer:"auto_review"}},turn={...start,method:"turn/start"},answer=approvalsReviewer=>({result:{thread:{},approvalPolicy:"on-request",...(approvalsReviewer?{approvalsReviewer}:{})}});
  for(const [targetUrl,said,reviews] of [["ws://has",answer("auto_review"),true],["ws://none",answer("user"),false],["ws://old",answer(null),false],["ws://refuses",{error:{message:"approvalsReviewer auto_review is not allowed"}},false]]){
    const again=forms.again(start,said,{targetUrl});assert.equal(again?.params.approvalsReviewer,said.error?"user":undefined,targetUrl);
    assert.equal(forms.reviews(targetUrl),reviews,targetUrl);assert.equal(forms.forTarget(turn,{targetUrl}).params.approvalsReviewer,reviews?"auto_review":"user",targetUrl);
  }
  assert.equal(forms.again(turn,{result:{turn:{}}},{targetUrl:"ws://has"}),null);assert.equal(forms.reviews("ws://has"),true,"a turn's answer names no reviewer");
});

test("Codex policy adapter auto-resolves decisive read-only and workspace-write actions with native response shapes",()=>{
  const edit={id:1,method:"item/fileChange/requestApproval",params:{threadId:"t",path:"/repo/src/a.js"}};
  const allowed=resolveCodexApprovalByPolicy(edit,{profile:"edits",workspace:"/repo"});
  assert.equal(allowed.handled,true);assert.equal(allowed.policy.decision,"ALLOW");assert.deepEqual(allowed.result,{decision:"accept"});
  const rejected=resolveCodexApprovalByPolicy(edit,{profile:"read-only",workspace:"/repo"});
  assert.equal(rejected.policy.decision,"REJECT");assert.deepEqual(rejected.result,{decision:"decline"});
});

test("Codex permission escalation stays confirmable unless profile or provenance makes it unsafe",()=>{
  const request={id:2,method:"item/permissions/requestApproval",params:{threadId:"t",permissions:{network:{enabled:true}}}};
  assert.equal(resolveCodexApprovalByPolicy(request,{profile:"supervised",workspace:"/repo",provenance:"trusted"}).handled,false);
  const rejected=resolveCodexApprovalByPolicy({...request,params:{...request.params,provenance:"untrusted"}},{profile:"supervised",workspace:"/repo"});
  assert.equal(rejected.handled,true);assert.deepEqual(rejected.result,{permissions:{},scope:"turn"});
  assert.deepEqual(codexApprovalResponse(request,"ALLOW"),{permissions:{network:{enabled:true}},scope:"turn"});
});

test("Codex legacy approval forms use their native approved or denied payloads",()=>{
  const patch={id:3,method:"applyPatchApproval",params:{threadId:"t",path:"/repo/src/a.js"}};
  assert.deepEqual(codexApprovalResponse(patch,"ALLOW"),{decision:"approved"});
  assert.deepEqual(codexApprovalResponse(patch,"REJECT"),{decision:{denied:{rejection:"rejected by Trebell policy"}}});
});

test("Auto Guarded confirms known external network or deployment actions",()=>{
  const request={id:4,method:"item/commandExecution/requestApproval",params:{threadId:"t",command:"git push origin main",_meta:{externalSideEffect:true,riskLevel:"high",reversibility:"none"}}};
  const resolved=resolveCodexApprovalByPolicy(request,{profile:"auto",workspace:"/repo"});
  assert.equal(resolved.handled,false);assert.equal(resolved.policy.decision,"CONFIRM");
});
