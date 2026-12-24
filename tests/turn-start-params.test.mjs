// The parameters of a message's turn from the shared module (src/turn-start-params.mjs), which the classic window, the new UI and the
// server's submit all build them with. Each row the classic window was recorded with (ui/e2e/turn-start-params.spec.js, kept in
// tests/goldens/turn-start/) must give exactly what the window sent, keys in the same order, from the inputs the window had.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import * as contextProvenance from "../src/context-provenance.mjs";
import { resolveRecipeExecution } from "../src/recipes.mjs";
import { sharedRuntimeCapabilities } from "../src/runtime-capabilities.mjs";
import { permissionPreset } from "../src/thread-start-params.mjs";
import { turnInput, turnSandboxPolicy, turnStartParams, turnToolNamespaces } from "../src/turn-start-params.mjs";

const GOLDENS=new URL("./goldens/turn-start/",import.meta.url);
const MODES=["supervised","edits","auto","full","read-only"];
const json=value=>JSON.stringify(value);
// The collaboration modes the relay lists for Claude Code and Cursor (its collaborationMode/list), and those Codex lists, whose Plan
// has an effort of its own.
const RELAY_MODES=[{mode:"default",name:"Default"},{mode:"plan",name:"Plan"}];
const CODEX_MODES=[{mode:"plan",name:"Plan",model:null,reasoning_effort:"medium"},{mode:"default",name:"Default",model:null,reasoning_effort:null}];
// A Codex model's catalog row that offers the Fast tier, under Codex's id for it.
const CODEX_ROW={id:"gpt-5.6",name:"GPT-5.6",serviceTiers:[{id:"priority",name:"Fast"}],defaultServiceTier:null};

// What the window had for a row, from what its golden keeps of what the window was given (window: the model catalog, the context packet
// the GUI server answered, the project's recipe): the thread as its placeholder, the folder the row's message went to, the access level
// picked (a recipe's own for its message, as the GUI server resolves it, with its context and tools), Thinking and Speed as the pickers
// saved them for the model, the model's catalog row, the files as saved (their placeholders), the tools the window has where the row
// starts as App's specializedToolAvailability gives them (the desktop's, source control in a project, delegation where the harness takes
// Trebell's dynamic tools), the harness's shared capabilities (the fixtures' bootstrap names none), the context packet as the window
// asked for it (seed only for Native, none in a General chat) and no agent of the harness's picked (the fixtures list none). Claude
// Code lists the collaboration modes Default and Plan (the relay's collaborationMode/list) and the composer is on Default; Native lists
// none. No Codex thread is open.
function windowInputs(row,window){
  const projectless=row.where==="general",runtimeCapabilities=sharedRuntimeCapabilities(row.runtime),key=[row.runtime,row.provider,row.model].join(":");
  const recipe=row.recipe?resolveRecipeExecution(window.recipe,{projectPath:"<repo>",input:row.recipe.input,currentPermission:row.permissionMode,runtime:row.runtime,toolPolicyEnforced:row.runtime==="native",environmentIsolated:false}):null;
  const text=recipe?recipe.turnInput:row.taskText;
  return {
    threadId:"<thread>",model:row.model,provider:row.provider,agentRuntime:row.runtime,cwd:projectless?"<general>":"<repo>",permissionMode:recipe?recipe.permissionMode:row.permissionMode,providerAgent:"",
    settings:row.picks?{modelReasoningEfforts:{[key]:row.picks.effort},modelServiceTiers:{[key]:row.picks.tier}}:{},
    metadata:window.catalog.find(item=>item.id===row.model),codexThread:null,collaborationModes:row.runtime==="claude"?RELAY_MODES:[],collaborationMode:"default",
    input:turnInput(row.runtime,text,row.files.map(name=>"<attachments>/<stamp>-"+name)),text,
    availability:{...row.desktop,sourceControl:!projectless,delegation:Boolean(runtimeCapabilities.delegation&&runtimeCapabilities.dynamicTools)},runtimeCapabilities,
    contextPacket:projectless?null:contextProvenance.repositoryContextDeliveryPacket(window.contextPacket,{seedOnly:row.runtime==="native"}),contextProvenance,
    goalContext:null,additionalContext:recipe?{"trebell.recipe":{kind:"application",value:recipe.context}}:null,toolAllowlist:recipe?recipe.toolAllowlist:null,
  };
}

for(const name of ["native-hosted","native-desktop","claude-code"]){
  test(`each row of tests/goldens/turn-start/${name}.json gives the turn/start the classic window sent`,async()=>{
    const {window,rows}=JSON.parse(await readFile(new URL(name+".json",GOLDENS),"utf8"));
    assert.ok(rows.length>0);
    for(const row of rows){
      const params=turnStartParams(windowInputs(row,window));
      assert.deepEqual(params,row.params,row.name);
      assert.equal(json(params),json(row.params),`${row.name}: the keys go in the order the window sends them`);
    }
  });
}

test("every access level runs its turn in its own approval policy and sandbox, and any other level in Supervised's",()=>{
  const sandboxes=Object.fromEntries(MODES.map(mode=>[mode,turnSandboxPolicy(mode,"<repo>")]));
  const writes={type:"workspaceWrite",writableRoots:["<repo>"],networkAccess:true,excludeTmpdirEnvVar:false,excludeSlashTmp:false};
  assert.deepEqual(sandboxes,{supervised:writes,edits:writes,auto:writes,full:{type:"dangerFullAccess"},"read-only":{type:"readOnly",networkAccess:false}});
  for(const mode of [undefined,null,"","plan","toString"])assert.deepEqual(turnSandboxPolicy(mode,"<repo>"),writes,String(mode));
  // The approval policy is the access level's preset (src/thread-start-params.mjs), as the thread started with.
  for(const mode of MODES){
    const params=turnStartParams({threadId:"t",model:"gpt-5.6",provider:"openai",agentRuntime:"native",cwd:"<repo>",permissionMode:mode,input:[],text:""});
    assert.equal(params.approvalPolicy,permissionPreset(mode).approvalPolicy,mode);assert.deepEqual(params.sandboxPolicy,sandboxes[mode],mode);
  }
});

test("a Codex turn sends the effort and tier picked for its model, the effort also in its collaboration mode, its files named in its text and its access level as Trebell's own param, and none of the relay's agent, model label, model provider or access level",()=>{
  const params=turnStartParams({
    threadId:"t",model:"gpt-5.6",provider:"openai",agentRuntime:"codex",cwd:"<repo>",permissionMode:"edits",providerAgent:"reviewer",
    settings:{modelReasoningEfforts:{"codex:openai:gpt-5.6":"high"},modelServiceTiers:{"codex:openai:gpt-5.6":"priority"}},metadata:CODEX_ROW,collaborationModes:CODEX_MODES,collaborationMode:"plan",
    // A document's line names the file its text was extracted to; an image's never asks for one.
    input:turnInput("codex","Review these.",["H:/a/spec.pdf","H:/a/diagram.PNG","H:/a/voice.mp3"],{displayName:path=>path.split("/").pop(),textPath:path=>/\.(pdf|PNG)$/.test(path)?path+".txt":null}),
    text:"Review these and commit them.",availability:{sourceControl:true,delegation:true},runtimeCapabilities:sharedRuntimeCapabilities("codex"),
  });
  assert.deepEqual(Object.keys(params),["threadId","model","cwd","_trebellPermissionMode","effort","serviceTier","collaborationMode","approvalPolicy","sandboxPolicy","input"]);
  assert.equal(params._trebellPermissionMode,"edits");
  assert.equal(params.effort,"high");assert.equal(params.serviceTier,"priority");
  assert.deepEqual(params.collaborationMode,{mode:"plan",settings:{model:"gpt-5.6",reasoning_effort:"high",developer_instructions:null}},"Codex gives the mode precedence over the effort");
  assert.deepEqual(params.input,[
    {type:"text",text:'Review these.\n\n[File attachment "spec.pdf" at H:/a/spec.pdf, readable as text at H:/a/spec.pdf.txt]\n[Image attachment "diagram.PNG" at H:/a/diagram.PNG]\n[Audio attachment "voice.mp3" at H:/a/voice.mp3]',textElements:[]},
    {type:"localImage",path:"H:/a/diagram.PNG"},{type:"localAudio",path:"H:/a/voice.mp3"},
  ]);
  // A Codex turn with no choice of its own sends neither, and Codex keeps the thread's.
  assert.deepEqual(Object.keys(turnStartParams({threadId:"t",model:"gpt-5.6",agentRuntime:"codex",cwd:"<repo>",input:[],text:""})),["threadId","model","cwd","_trebellPermissionMode","approvalPolicy","sandboxPolicy","input"]);
});

test("a Codex turn on the thread the window has open keeps what Codex reported for it while it runs that model, and a custom model's effort and tier apply with nothing picked",()=>{
  const codex=inputs=>turnStartParams({threadId:"t",model:"gpt-5.6",provider:"openai",agentRuntime:"codex",cwd:"<repo>",metadata:CODEX_ROW,collaborationModes:CODEX_MODES,collaborationMode:"default",input:[],text:"",runtimeCapabilities:sharedRuntimeCapabilities("codex"),...inputs});
  const choices=params=>[params.effort,params.serviceTier,params.collaborationMode?.settings.reasoning_effort];
  const settings={modelReasoningEfforts:{"codex:openai:gpt-5.6":"high"},modelServiceTiers:{"codex:openai:gpt-5.6":"default"}};
  const thread={threadId:"t",model:"gpt-5.6",effort:"low",serviceTier:"priority"};
  assert.deepEqual(choices(codex({settings,codexThread:thread})),["low","priority","low"],"the thread's own");
  assert.deepEqual(choices(codex({settings,codexThread:{...thread,threadId:"other"}})),["high","default","high"],"another thread's are not this one's");
  assert.deepEqual(choices(codex({settings,codexThread:{...thread,model:"gpt-6-sol"}})),["high","default","high"],"the thread's on another model do not apply");
  // Nothing picked: no effort or tier goes, and the mode keeps its own effort (Plan's medium).
  const bare=codex({collaborationMode:"plan"});
  assert.deepEqual(Object.keys(bare),["threadId","model","cwd","_trebellPermissionMode","collaborationMode","approvalPolicy","sandboxPolicy","input"]);assert.equal(bare._trebellPermissionMode,"supervised");
  assert.equal(bare.collaborationMode.settings.reasoning_effort,"medium");
  // A custom model saved in Settings for Codex gives its own effort and tier; one saved for another harness does not.
  const custom={customModels:[{id:"house-model",runtime:"codex",effort:"xhigh",serviceTier:"flex"},{id:"other-model",runtime:"claude",effort:"high",serviceTier:"fast"}]};
  assert.deepEqual(choices(codex({model:"house-model",metadata:{},settings:custom})),["xhigh","flex","xhigh"]);
  assert.deepEqual(choices(codex({model:"other-model",metadata:{},settings:custom})),[undefined,undefined,null]);
});

test("Claude Code's turn runs in the collaboration mode the composer is on, among those it listed, on the turn's model unless the mode names its own; a mode not listed, or a harness that takes none, sends none",()=>{
  const turn=inputs=>turnStartParams({threadId:"t",model:"default",provider:"openai",agentRuntime:"claude",cwd:"<repo>",metadata:{id:"default",name:"Claude Fixture"},collaborationModes:RELAY_MODES,input:[],text:"",runtimeCapabilities:sharedRuntimeCapabilities("claude"),...inputs});
  // Its Thinking goes as the relay's effort, never into the mode.
  const plan=turn({collaborationMode:"plan",settings:{modelReasoningEfforts:{"claude:openai:default":"high"}}});
  assert.deepEqual(plan.collaborationMode,{mode:"plan",settings:{model:"default",reasoning_effort:null,developer_instructions:null}});
  assert.equal(plan.reasoningEffort,"high");
  assert.deepEqual(Object.keys(plan),["threadId","model","cwd","agent","modelLabel","permissionProfile","reasoningEffort","serviceTier","collaborationMode","approvalPolicy","sandboxPolicy","input"]);
  assert.deepEqual(turn({collaborationMode:"default"}).collaborationMode,{mode:"default",settings:{model:"default",reasoning_effort:null,developer_instructions:null}});
  assert.equal(turn({collaborationModes:[{mode:"plan",name:"Plan",model:"opus-plan"}],collaborationMode:"plan"}).collaborationMode.settings.model,"opus-plan");
  assert.equal("collaborationMode" in turn({collaborationMode:"review"}),false,"a mode the harness did not list");
  assert.equal("collaborationMode" in turn({collaborationMode:"plan",runtimeCapabilities:sharedRuntimeCapabilities("native")}),false,"Native takes no collaboration mode");
  assert.equal("collaborationMode" in turn({collaborationMode:"plan",runtimeCapabilities:undefined}),false,"no capabilities given: none");
});

test("a goal's guidance follows the repository context and a recipe's context follows it, and a resumed goal's turn carries no input",()=>{
  const packet={instructionInjection:"Keep the API stable.",untrustedInjection:"Evidence lines.",items:[]};
  const params=turnStartParams({
    threadId:"t",model:"gpt-5.6",agentRuntime:"codex",cwd:"<repo>",input:[],text:"Fix the build.",contextPacket:packet,contextProvenance,
    goalContext:{"trebell.goal":{kind:"application",value:"Goal: fix the build."}},additionalContext:{"trebell.recipe":{kind:"application",value:"Recipe context."}},toolAllowlist:["trebell_repo"],
  });
  assert.deepEqual(Object.keys(params.additionalContext),["trebell.repo_instructions","trebell.repo_evidence","trebell.goal","trebell.recipe"]);
  assert.deepEqual(params.additionalContext["trebell.repo_evidence"],{kind:"untrusted",value:"Evidence lines."},"a harness other than Native gets the packet's evidence");
  assert.deepEqual(params.input,[]);assert.deepEqual(params.toolAllowlist,["trebell_repo"]);
  assert.deepEqual(Object.keys(params).slice(-3),["input","toolAllowlist","additionalContext"]);
  // Native gets the repository seed of the same packet, with no task line for the message it carries.
  const native=turnStartParams({threadId:"t",model:"gpt-5.6",provider:"openai",agentRuntime:"native",cwd:"<repo>",input:[],text:"Fix the build.",contextPacket:{...packet,items:[{path:"src/build.js",reasons:["named in the task"]}],task:"Fix the build."},contextProvenance});
  assert.match(native.additionalContext["trebell.repo_evidence"].value,/^Trebell repository seed .*\nLikely relevant paths:\n- src\/build\.js/s);
  assert.doesNotMatch(native.additionalContext["trebell.repo_evidence"].value,/Task: /);
  // An empty list of tools, a packet with nothing in it and no context at all send no key.
  const bare=turnStartParams({threadId:"t",model:"gpt-5.6",agentRuntime:"codex",cwd:"<repo>",input:[],text:"",contextPacket:{items:[]},contextProvenance,toolAllowlist:[]});
  assert.equal("toolAllowlist" in bare,false);assert.equal("additionalContext" in bare,false);
});

test("Native sends its saved Thinking and Speed only where the model offers them, and a measured model's own level with none saved",()=>{
  const native=(model,settings,metadata={})=>turnStartParams({threadId:"t",model,provider:"openai",agentRuntime:"native",cwd:"<repo>",settings,metadata,input:[],text:""});
  assert.equal(native("gpt-6-luna",{}).reasoningEffort,"max","the level Native was measured with on gpt-6-luna");
  assert.equal("serviceTier" in native("gpt-6-luna",{}),false,"Standard sends none");
  const picked=native("gpt-6-luna",{modelReasoningEfforts:{"native:openai:gpt-6-luna":"low"},modelServiceTiers:{"native:openai:gpt-6-luna":"fast"}});
  assert.deepEqual([picked.reasoningEffort,picked.serviceTier],["low","fast"]);
  assert.deepEqual(Object.keys(picked).slice(0,6),["threadId","model","modelProvider","reasoningEffort","serviceTier","cwd"]);
  // A level saved before the model's list narrowed gives way to the provider's own: OpenAI would refuse it and fail the turn.
  assert.equal("reasoningEffort" in native("gpt-5",{modelReasoningEfforts:{"native:openai:gpt-5":"xhigh"}}),false);
  assert.equal(native("gpt-5.6",{},{name:"GPT-5.6"}).modelLabel,"GPT-5.6");assert.equal(native("gpt-5.6",{}).modelLabel,null);
});

test("a harness on the relay gets the composer's effort, speed and model settings it takes, as its saved picks give them",()=>{
  const metadata={id:"composer-2",name:"Composer 2",modelOptions:[{id:"context",label:"Context",type:"select",choices:[{value:"200k"},{value:"1m"}],defaultValue:"200k"},{id:"thinking",type:"boolean",defaultValue:"true"}]};
  const settings={modelReasoningEfforts:{"cursor:cursor:composer-2":"high"},modelServiceTiers:{"cursor:cursor:composer-2":"fast"},modelOptionValues:{"cursor:cursor:composer-2":{context:"1m",thinking:"false",gone:"x"}}};
  const params=turnStartParams({threadId:"t",model:"composer-2",provider:"cursor",agentRuntime:"cursor",cwd:"<repo>",permissionMode:"auto",providerAgent:"planner",settings,metadata,input:[],text:""});
  assert.deepEqual(params,{threadId:"t",model:"composer-2",cwd:"<repo>",agent:"planner",modelLabel:"Composer 2",permissionProfile:"auto",reasoningEffort:"high",serviceTier:"fast",modelOptions:{context:"1m",thinking:"false"},approvalPolicy:"untrusted",sandboxPolicy:turnSandboxPolicy("auto","<repo>"),input:[]});
});

test("a message's tools are those its words select among the window's, only for a harness that adds tools as a message asks",()=>{
  const all={browser:true,computer:true,sourceControl:true,delegation:true},task="Check the page in a browser, then commit the fix.";
  assert.deepEqual(turnToolNamespaces(task,all,sharedRuntimeCapabilities("native")),["trebell_browser","trebell_source_control"]);
  assert.deepEqual(turnToolNamespaces(task,{...all,browser:false},sharedRuntimeCapabilities("native")),["trebell_source_control"]);
  for(const runtime of ["codex","claude","opencode","cursor"])assert.deepEqual(turnToolNamespaces(task,all,sharedRuntimeCapabilities(runtime)),[],runtime);
  assert.deepEqual(turnToolNamespaces(task,all),[],"no capabilities given: none");
});

test("a message's files on the relay: an image and an audio file go as items of their own, by their extension in any letter case, and any other file as a mention by its saved name",()=>{
  const paths=["C:\\up\\1765000000000-0a1b2c3d-shot.JPEG","/up/voice.Flac","/up/1765000000000-0a1b2c3d-notes.txt","/up/archive.png.zip","/up/plain"];
  assert.deepEqual(turnInput("claude","Look.",paths),[
    {type:"text",text:"Look.",textElements:[]},
    {type:"localImage",path:paths[0]},{type:"localAudio",path:paths[1]},
    {type:"mention",name:"1765000000000-0a1b2c3d-notes.txt",path:paths[2]},{type:"mention",name:"archive.png.zip",path:paths[3]},{type:"mention",name:"plain",path:paths[4]},
  ]);
  assert.deepEqual(turnInput("native","Hi",undefined),[{type:"text",text:"Hi",textElements:[]}]);
  // Codex: the typed text whole, the files' lines after a blank line (a file with no name of its own reads as an attachment), the
  // images and audio as items, empty paths left out.
  assert.deepEqual(turnInput("codex","",["","/up/a.txt",null,"/up/"]).map(item=>item.text),['[File attachment "a.txt" at /up/a.txt]\n[File attachment "attachment" at /up/]']);
  assert.deepEqual(turnInput("codex","Hi",[]),[{type:"text",text:"Hi",textElements:[]}]);
});

test("inputs left out read as none: Supervised, no agent, no picks, no tools, no context and no recipe",()=>{
  const params=turnStartParams({threadId:"t",model:"gpt-5.6",provider:"agentrouter",agentRuntime:"native",cwd:"<repo>",input:[{type:"text",text:"Hi",textElements:[]}],text:"Hi"});
  assert.deepEqual(params,{threadId:"t",model:"gpt-5.6",modelProvider:"agentrouter",cwd:"<repo>",agent:null,modelLabel:null,permissionProfile:"supervised",approvalPolicy:"on-request",sandboxPolicy:turnSandboxPolicy("supervised","<repo>"),input:[{type:"text",text:"Hi",textElements:[]}]});
});
