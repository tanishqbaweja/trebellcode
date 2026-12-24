import test from "node:test";
import assert from "node:assert/strict";
import { codexApprovalResponse, resolveCodexApprovalByPolicy, withCodexReviewer, withCodexSupervision } from "../src/codex-policy-adapter.mjs";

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

test("each request that sets how Codex's turns run names the person as the one it asks, unless it names a reviewer itself",()=>{
  for(const method of ["thread/start","thread/resume","thread/fork","turn/start"]){
    const plain={id:1,method,params:{threadId:"t"}},named={id:2,method,params:{threadId:"t",approvalsReviewer:"auto_review"}};
    assert.deepEqual(withCodexReviewer(plain),{...plain,params:{threadId:"t",approvalsReviewer:"user"}},method);assert.equal(withCodexReviewer(named),named,method);
  }
  for(const other of [{id:3,method:"thread/list",params:{}},{id:4,result:{}},{method:"initialized"}])assert.equal(withCodexReviewer(other),other);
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
