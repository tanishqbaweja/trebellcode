import test from "node:test";
import assert from "node:assert/strict";
import { classifyPolicyAction, evaluatePolicy, POLICY_ALLOW, POLICY_CONFIRM, POLICY_REJECT, policyPathInside } from "../src/policy-engine.mjs";

test("policy engine normalizes high-level permission profiles into allow confirm reject",()=>{
  assert.equal(evaluatePolicy({profile:"full",kind:"execute"}).decision,POLICY_ALLOW);
  assert.equal(evaluatePolicy({profile:"supervised",kind:"edit"}).decision,POLICY_CONFIRM);
  assert.equal(evaluatePolicy({profile:"read-only",kind:"edit"}).decision,POLICY_REJECT);
  assert.equal(evaluatePolicy({profile:"workspace-write",kind:"edit",workspace:"/repo",requestedPath:"/repo/src/a.js"}).decision,POLICY_ALLOW);
});

test("policy engine keeps hard workspace and permission boundaries above user allow rules",()=>{
  const outside=evaluatePolicy({profile:"workspace-write",kind:"edit",workspace:"/repo",requestedPath:"/other/a.js",rules:[{effect:"ALLOW",kind:"edit"}]});
  assert.equal(outside.decision,POLICY_REJECT);assert.match(outside.reason,/outside the active workspace/i);
  const relative=evaluatePolicy({profile:"workspace-write",kind:"edit",workspace:"/repo",requestedPath:"src/a.js"});
  assert.equal(relative.decision,POLICY_ALLOW);
  const traversal=evaluatePolicy({profile:"workspace-write",kind:"edit",workspace:"/repo",requestedPath:"../other/a.js",rules:[{effect:"ALLOW",kind:"edit"}]});
  assert.equal(traversal.decision,POLICY_REJECT);assert.match(traversal.reason,/outside the active workspace/i);
  const readonly=evaluatePolicy({profile:"read-only",kind:"execute",rules:[{effect:"ALLOW",kind:"execute"}]});
  assert.equal(readonly.decision,POLICY_REJECT);
});

test("Auto Guarded escalates known high-risk side effects and rejects critical untrusted irreversible actions",()=>{
  const push=evaluatePolicy({profile:"auto",kind:"execute",action:"git push origin main",externalSideEffect:true,riskLevel:"high",reversibility:"none"});
  assert.equal(push.decision,POLICY_CONFIRM);
  const injected=evaluatePolicy({profile:"auto",kind:"execute",action:"destroy production",riskLevel:"critical",externalSideEffect:true,reversibility:"none",provenance:"untrusted"});
  assert.equal(injected.decision,POLICY_REJECT);
  assert.equal(evaluatePolicy({profile:"auto",kind:"execute"}).decision,POLICY_CONFIRM,"a command nothing names is asked about");
  assert.equal(evaluatePolicy({profile:"supervised",kind:"other",requestedPermissionEscalation:true,provenance:"trusted"}).decision,POLICY_CONFIRM);
  assert.equal(evaluatePolicy({profile:"supervised",kind:"other",requestedPermissionEscalation:true,provenance:"untrusted"}).decision,POLICY_REJECT);
});

// The table of docs/ui-spec/05-requests.md REQUEST-LEVEL-01: what each level lets pass, asks about and refuses.
test("REQUEST-LEVEL-01: each access level gives the same answer to a read, an edit, a command, a page and an unknown tool",()=>{
  const allow=POLICY_ALLOW,ask=POLICY_CONFIRM,no=POLICY_REJECT,at={workspace:"/repo"},run=command=>({...at,kind:"execute",rawInput:{command}}),edit=(...requestedPaths)=>({...at,kind:"edit",requestedPaths});
  const steps={
    read:{...at,kind:"read",rawInput:{path:"src/a.js"}},readOutside:{...at,kind:"read",rawInput:{path:"../b.js"}},
    edit:edit("src/a.js","/repo/b.js"),editOneOutside:edit("src/a.js","../b.js"),editUnnamed:edit(),editGitFolder:edit(".git/hooks/pre-commit"),
    test:run("npm test"),push:run("git push"),commandOutside:{...at,kind:"execute",rawInput:{command:"npm test",cwd:"../other"}},commandUnnamed:{...at,kind:"execute"},
    page:{...at,kind:"fetch",rawInput:{url:"https://example.com"}},host:{...at,kind:"network",rawInput:{host:"example.com"}},unknownTool:{...at,kind:"other",action:"create_issue"},
  };
  const levels={
    "read-only":{read:allow,readOutside:no,edit:no,editOneOutside:no,editUnnamed:no,editGitFolder:no,test:no,push:no,commandOutside:no,commandUnnamed:no,page:allow,host:no,unknownTool:no},
    supervised:{read:ask,readOutside:no,edit:ask,editOneOutside:no,editUnnamed:ask,editGitFolder:ask,test:ask,push:ask,commandOutside:no,commandUnnamed:ask,page:ask,host:ask,unknownTool:ask},
    edits:{read:ask,readOutside:no,edit:allow,editOneOutside:no,editUnnamed:ask,editGitFolder:ask,test:ask,push:ask,commandOutside:no,commandUnnamed:ask,page:ask,host:ask,unknownTool:ask},
    auto:{read:allow,readOutside:no,edit:allow,editOneOutside:no,editUnnamed:ask,editGitFolder:ask,test:allow,push:ask,commandOutside:no,commandUnnamed:ask,page:allow,host:ask,unknownTool:ask},
    full:{read:allow,readOutside:allow,edit:allow,editOneOutside:allow,editUnnamed:allow,editGitFolder:allow,test:allow,push:allow,commandOutside:allow,commandUnnamed:allow,page:allow,host:allow,unknownTool:allow},
  };
  for(const [level,answers] of Object.entries(levels))assert.deepEqual(Object.fromEntries(Object.entries(steps).map(([name,step])=>[name,evaluatePolicy({profile:level,...step}).decision])),answers,level);
});

test("REQUEST-LEVEL-02: Auto says why it asks, believes only Trebell's own word that a call does no harm, and refuses an untrusted source's destructive step",()=>{
  const at={profile:"auto",workspace:"/repo"},why=step=>evaluatePolicy({...at,...step}).why??null;
  assert.equal(why({kind:"execute",rawInput:{command:"npm test && git push"}}),"It sends commits to another computer.");
  assert.equal(why({kind:"execute",rawInput:{command:"rm",args:["-rf","dist"]}}),"It deletes files.");
  assert.equal(why({kind:"execute",rawInput:{CommandLine:"git push",Cwd:"/repo"}}),"It sends commits to another computer.","Antigravity's own words for it");
  assert.equal(why({kind:"execute",rawInput:{patterns:["npm test","git push"]}}),"It sends commits to another computer.","OpenCode names the commands of a line one by one");
  assert.equal(why({kind:"edit"}),"Trebell cannot tell which file it changes.");
  assert.equal(why({kind:"edit",requestedPath:".git/config"}),"It works in Git's own folder.");
  assert.equal(why({kind:"other",action:"create_issue"}),"Trebell cannot tell what it does.");
  assert.equal(why({kind:"edit",requestedPath:"src/release-notes.md",action:"Edit release-notes.md"}),null,"a file's name says nothing about the edit");
  // What a harness says of its own call can make it ask, never let it pass. Trebell's own list of tools is believed.
  const push={kind:"execute",rawInput:{command:"git push"},riskLevel:"low",externalSideEffect:false,reversibility:"full"};
  assert.equal(why(push),"It sends commits to another computer.");
  assert.equal(why({kind:"other",action:"trebell_browser.back",riskLevel:"low",described:true}),null);
  assert.equal(why({kind:"other",action:"trebell_source_control.push",riskLevel:"high",externalSideEffect:true,described:true}),"It acts outside this computer.");
  assert.equal(evaluatePolicy({...at,kind:"execute",rawInput:{command:"rm -rf dist"},provenance:"untrusted"}).decision,POLICY_REJECT);
  assert.equal(evaluatePolicy({...at,kind:"execute",rawInput:{command:"rm -rf dist"},provenance:"model"}).decision,POLICY_CONFIRM,"the person decides, not the level");
});

test("explicit user rules can tighten or relax actions inside profile hard boundaries",()=>{
  const reject=evaluatePolicy({profile:"full",kind:"execute",action:"deploy prod",rules:[{effect:"REJECT",actionPrefix:"deploy",reason:"No deployments"}]});
  assert.equal(reject.decision,POLICY_REJECT);assert.equal(reject.reason,"No deployments");
  const allow=evaluatePolicy({profile:"supervised",kind:"execute",action:"npm test",rules:[{effect:"ALLOW",action:"npm test"}]});
  assert.equal(allow.decision,POLICY_ALLOW);
  const scoped=evaluatePolicy({profile:"supervised",kind:"edit",workspace:"/repo",requestedPath:"/repo/safe/file.js",rules:[{effect:"ALLOW",kind:"edit",pathPrefix:"/repo/safe"}]});
  assert.equal(scoped.decision,POLICY_ALLOW);
  const sibling=evaluatePolicy({profile:"supervised",kind:"edit",workspace:"/repo",requestedPath:"/repo/safe-evil/file.js",rules:[{effect:"ALLOW",kind:"edit",pathPrefix:"/repo/safe"}]});
  assert.equal(sibling.decision,POLICY_CONFIRM);
  const escaped=evaluatePolicy({profile:"full",kind:"edit",requestedPath:"/repo/safe/../outside/file.js",rules:[{effect:"ALLOW",kind:"edit",pathPrefix:"/repo/safe"}]});
  assert.equal(escaped.decision,POLICY_ALLOW,"Full Access still allows by profile, but not because the scoped rule matched");
  assert.equal(escaped.rule,null);
});

test("policy action classification derives useful side-effect metadata without claiming certainty",()=>{
  const push=classifyPolicyAction({kind:"execute",action:"git push origin main",rawInput:{cwd:"/repo"},workspace:"/repo"});
  assert.equal(push.externalSideEffect,true);assert.equal(push.riskLevel,"high");assert.equal(push.reversibility,"none");assert.equal(push.idempotent,false);
  const read=classifyPolicyAction({kind:"read",action:"Read file",rawInput:{path:"/repo/src/a.js"},workspace:"/repo"});
  assert.equal(read.pathInsideWorkspace,true);assert.equal(read.riskLevel,"low");assert.equal(read.externalSideEffect,false);
  const argvPush=classifyPolicyAction({kind:"execute",action:"trebell_terminal.run",rawInput:{command:"git",args:["push","origin","main"],cwd:"/repo"},workspace:"/repo"});
  assert.equal(argvPush.externalSideEffect,true);assert.equal(argvPush.riskLevel,"high");assert.equal(argvPush.reversibility,"none");
  const argvDelete=classifyPolicyAction({kind:"execute",action:"trebell_terminal.run",rawInput:{command:"rm",args:["-rf","dist"],cwd:"/repo"},workspace:"/repo",provenance:"untrusted"});
  assert.equal(argvDelete.riskLevel,"critical");assert.equal(argvDelete.reversibility,"none");
  assert.equal(policyPathInside("C:\\repo","c:\\repo\\src\\a.js"),true);
  assert.equal(policyPathInside("C:\\repo","src\\a.js"),true);
  assert.equal(policyPathInside("C:\\repo","..\\outside\\a.js"),false);
});
