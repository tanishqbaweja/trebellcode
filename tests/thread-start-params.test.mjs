// The parameters of a new thread from the shared module (src/thread-start-params.mjs), which the classic window, the new UI and the
// server's submit all build them with. Each row the classic window was recorded with (ui/e2e/thread-start-params.spec.js, kept in
// tests/goldens/thread-start/) must give exactly what the window sent, keys in the same order, from the inputs the window had.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { sharedRuntimeCapabilities } from "../src/runtime-capabilities.mjs";
import * as toolCatalog from "../src/shared-tool-catalog.mjs";
import { harnessThreadOptions, permissionPreset, relayHarness, threadStartParams } from "../src/thread-start-params.mjs";

const GOLDENS=new URL("./goldens/thread-start/",import.meta.url);
const MODES=["supervised","edits","auto","full","read-only"];

// What the window had for a row: its folder as the golden's placeholder, the harness's shared capabilities (the fixtures' bootstrap
// names none, so the window takes these), the tools it has where the row starts as App's specializedToolAvailability gives them (the
// desktop's, source control in a project, delegation where the harness takes Trebell's dynamic tools), no agent of the harness's
// picked (the fixtures list none) and no project of the harness's own (neither Native nor Claude Code keeps projects).
function windowInputs(row){
  const projectless=row.where==="general",runtimeCapabilities=sharedRuntimeCapabilities(row.runtime);
  return {
    model:row.model,provider:row.provider,agentRuntime:row.runtime,cwd:projectless?"<general>":"<repo>",projectless,permissionMode:row.permissionMode,providerAgent:"",taskText:row.taskText,
    availability:{...row.desktop,sourceControl:!projectless,delegation:Boolean(runtimeCapabilities.delegation&&runtimeCapabilities.dynamicTools)},
    runtimeCapabilities,toolCatalog,projectId:null,
  };
}

for(const name of ["native-hosted","native-desktop","claude-code"]){
  test(`each row of tests/goldens/thread-start/${name}.json gives the thread/start the classic window sent`,async()=>{
    const {rows}=JSON.parse(await readFile(new URL(name+".json",GOLDENS),"utf8"));
    assert.ok(rows.length>0);
    for(const row of rows){
      const params=threadStartParams(windowInputs(row));
      assert.deepEqual(params,row.params,row.name);
      assert.equal(JSON.stringify(params),JSON.stringify(row.params),`${row.name}: the keys go in the order the window sends them`);
    }
  });
}

test("every access level the composer offers starts in its own approval policy and sandbox, and any other level in Supervised's",()=>{
  assert.deepEqual(Object.fromEntries(MODES.map(mode=>[mode,permissionPreset(mode)])),{
    supervised:{approvalPolicy:"on-request",sandbox:"workspace-write"},
    edits:{approvalPolicy:"on-request",sandbox:"workspace-write"},
    auto:{approvalPolicy:"untrusted",sandbox:"workspace-write"},
    full:{approvalPolicy:"never",sandbox:"danger-full-access"},
    "read-only":{approvalPolicy:"on-request",sandbox:"read-only"},
  });
  // The keys are thread/start's own, in its order, as the thread's parameters take the preset as it is.
  for(const mode of MODES)assert.deepEqual(Object.keys(permissionPreset(mode)),["approvalPolicy","sandbox"],mode);
  for(const mode of [undefined,null,"","plan","toString","__proto__"])assert.deepEqual(permissionPreset(mode),permissionPreset("supervised"),String(mode));
  // Each call gives a new object, so a caller that changes one changes no other thread's.
  const first=permissionPreset("auto");first.sandbox="read-only";assert.equal(permissionPreset("auto").sandbox,"workspace-write");
});

test("a thread on the relay names its access level, Supervised when none is given, and a Codex thread names none",()=>{
  for(const runtime of ["native","claude","opencode","cursor","grok","antigravity","muse"]){
    assert.equal(relayHarness(runtime),true,runtime);
    for(const mode of MODES)assert.deepEqual(harnessThreadOptions(runtime,{permissionMode:mode}),{permissionProfile:mode},runtime+" "+mode);
    assert.deepEqual(harnessThreadOptions(runtime),{permissionProfile:"supervised"},runtime);
  }
  assert.equal(relayHarness("codex"),false);assert.deepEqual(harnessThreadOptions("codex",{permissionMode:"edits"}),{});
});

test("a Codex thread carries the project Codex keeps for its folder and its access level as Trebell's own param, and none of the relay's agent, model provider or access level",()=>{
  const params=threadStartParams({model:"gpt-5.6",provider:"openai",agentRuntime:"codex",cwd:"<repo>",projectless:false,permissionMode:"edits",providerAgent:"reviewer",taskText:"Summarize what this folder holds.",availability:{sourceControl:true,delegation:true},runtimeCapabilities:sharedRuntimeCapabilities("codex"),toolCatalog,projectId:"codex-project-1"});
  assert.deepEqual(Object.keys(params),["model","cwd","projectless","_trebellPermissionMode","projectId","approvalPolicy","sandbox","ephemeral","threadSource","dynamicTools","developerInstructions"]);
  assert.equal(params.projectId,"codex-project-1");assert.equal(params._trebellPermissionMode,"edits");
  // With no project of its own the key is left out, as for every relay harness.
  for(const projectId of [null,undefined,""])assert.equal("projectId" in threadStartParams({model:"gpt-5.6",agentRuntime:"codex",cwd:"<repo>",projectless:false,toolCatalog,projectId}),false,String(projectId));
});

test("inputs left out read as none: Supervised, no agent, no task, no tools and no project",()=>{
  const params=threadStartParams({model:"gpt-5.6",provider:"openai",agentRuntime:"native",cwd:"<repo>",projectless:false,toolCatalog});
  assert.deepEqual(params,{model:"gpt-5.6",modelProvider:"openai",cwd:"<repo>",projectless:false,agent:null,permissionProfile:"supervised",approvalPolicy:"on-request",sandbox:"workspace-write",ephemeral:false,threadSource:"trebell-code",dynamicTools:[],developerInstructions:""});
});
