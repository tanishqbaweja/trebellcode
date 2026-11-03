import test from "node:test";
import assert from "node:assert/strict";
import {harnessInventory,harnessThreadOptions,harnessTurnOptions,relayHarness,relayThreadPreferredModel,serviceTierPickerTitle} from "../ui/src/harness-turn-options.js";
import {agentPermissionModeFromStart,agentPermissionProfilePatch} from "../src/agent-relay.mjs";

test("every relay harness starts its thread in the composer's access level, Auto-accept edits included",()=>{
  for(const runtime of ["native","claude","opencode","cursor","grok","antigravity","muse"]){
    assert.equal(relayHarness(runtime),true,runtime);
    const options=harnessThreadOptions(runtime,{permissionMode:"edits"});
    assert.deepEqual(options,{permissionProfile:"edits"},runtime);
    // The relay reads the profile as sent; from a Codex-style sandbox and approval policy it could not tell edits from supervised.
    assert.equal(agentPermissionModeFromStart(options),"edits",runtime);
  }
  assert.deepEqual(harnessThreadOptions("cursor"),{permissionProfile:"supervised"},"no choice starts supervised");
  for(const runtime of ["codex","",null,undefined]){
    assert.equal(relayHarness(runtime),false,String(runtime));
    assert.deepEqual(harnessThreadOptions(runtime,{permissionMode:"full"}),{},"Codex takes the sandbox and approval policy instead");
  }
});

// Trebell Native's thread/start and turn/start carry the Codex-style sandbox and approval policy too (presetFor), which read as
// Supervised for Auto-accept edits: with the level beside them, the relay runs the session in the level the person picked, so an
// edit goes without a card, and every other level is read as before.
test("a Native thread and turn go in the composer's access level, Auto-accept edits included, not Supervised",()=>{
  const preset={edits:{sandbox:"workspace-write",approvalPolicy:"on-request"},supervised:{sandbox:"workspace-write",approvalPolicy:"on-request"},auto:{sandbox:"workspace-write",approvalPolicy:"untrusted"},full:{sandbox:"danger-full-access",approvalPolicy:"never"},"read-only":{sandbox:"read-only",approvalPolicy:"on-request"}};
  for(const [mode,policy] of Object.entries(preset)){
    assert.equal(agentPermissionModeFromStart({...policy,...harnessThreadOptions("native",{permissionMode:mode})}),mode,"thread/start in "+mode);
    const turn={approvalPolicy:policy.approvalPolicy,sandboxPolicy:{type:policy.sandbox==="danger-full-access"?"dangerFullAccess":policy.sandbox==="read-only"?"readOnly":"workspaceWrite"},...harnessTurnOptions("native",{permissionMode:mode,reasoningEffort:"high",serviceTier:"fast"})};
    assert.deepEqual(agentPermissionProfilePatch(turn),{permissionProfile:mode},"turn/start in "+mode);
  }
  // Native's effort and speed go in their own fields of its turn/start (modelProvider, reasoningEffort, serviceTier), as before.
  assert.deepEqual(harnessTurnOptions("native",{permissionMode:"edits",reasoningEffort:"high",serviceTier:"fast",modelOptions:{context:"1m"}}),{permissionProfile:"edits"});
});

test("a reopened relay thread keeps its saved model when the catalog lands",()=>{
  assert.equal(relayThreadPreferredModel("opencode",{model:"opencode/big-pickle"},"nvidia/nemotron"),"opencode/big-pickle");
  assert.equal(relayThreadPreferredModel("claude",{model:"claude-opus"},"claude-sonnet"),"claude-opus");
  assert.equal(relayThreadPreferredModel("codex",{model:"thread-model"},"composer-model"),"composer-model");
  assert.equal(relayThreadPreferredModel("opencode",null,"opencode/default"),"opencode/default");
});

// A Native thread opened before the catalog came (a fan-out child, or a thread opened right after a restart) shows its own model once it
// comes, not the composer's first pick, and a follow-up goes to that model.
test("a reopened Native thread keeps its saved model when the catalog lands",()=>{
  assert.equal(relayThreadPreferredModel("native",{model:"model-c"},"model-a"),"model-c");
  assert.equal(relayThreadPreferredModel("native",{},"model-a"),"model-a");
});

test("each harness's turn carries the access level and only the composer choices it takes",()=>{
  const choices={permissionMode:"edits",reasoningEffort:"high",serviceTier:"fast",modelOptions:{context:"1m",thinking:"true"}};
  assert.deepEqual(harnessTurnOptions("claude",choices),{permissionProfile:"edits",reasoningEffort:"high",serviceTier:"fast"});
  assert.deepEqual(harnessTurnOptions("opencode",choices),{permissionProfile:"edits",reasoningEffort:"high"});
  assert.deepEqual(harnessTurnOptions("grok",choices),{permissionProfile:"edits",reasoningEffort:"high"});
  assert.deepEqual(harnessTurnOptions("cursor",choices),{permissionProfile:"edits",reasoningEffort:"high",serviceTier:"fast",modelOptions:{context:"1m",thinking:"true"}});
  assert.deepEqual(harnessTurnOptions("antigravity",choices),{permissionProfile:"edits"},"Antigravity offers no effort, speed or model settings");
  assert.deepEqual(harnessTurnOptions("muse",{...choices,reasoningEffort:"ultra"}),{permissionProfile:"edits",reasoningEffort:"ultra"},"Muse Code takes the access level and the Thinking level");
  assert.deepEqual(harnessTurnOptions("muse"),{permissionProfile:"supervised",reasoningEffort:null},"no choice: Muse Code's own level");
  assert.deepEqual(harnessTurnOptions("codex",choices),{});
  assert.deepEqual(harnessTurnOptions("native",choices),{permissionProfile:"edits"},"Trebell Native takes the access level here and its effort and speed in its own fields");
  // Every turn carries the access level, so a mode changed between turns reaches the relay's turn/start permission patch.
  assert.deepEqual(agentPermissionProfilePatch(harnessTurnOptions("antigravity",{permissionMode:"full"})),{permissionProfile:"full"});
});

test("a turn with no effort, speed or model settings tells the harness to use its own defaults",()=>{
  assert.deepEqual(harnessTurnOptions("claude"),{permissionProfile:"supervised",reasoningEffort:null,serviceTier:null});
  assert.deepEqual(harnessTurnOptions("cursor",{permissionMode:"",reasoningEffort:"",serviceTier:undefined,modelOptions:null}),{permissionProfile:"supervised",reasoningEffort:null,serviceTier:null,modelOptions:{}});
  assert.deepEqual(harnessTurnOptions("cursor",{modelOptions:["context"]}).modelOptions,{},"only a settings object is sent");
});

test("a new chat shows the harness's own menus and drops another harness's",()=>{
  const claude={commands:[{name:"compact"}],agents:[{name:"reviewer"}],skills:[{name:"pdf"}]};
  assert.deepEqual(harnessInventory(claude),claude);
  // The next harness lists no agents or skills: they are cleared, not left from the previous harness.
  assert.deepEqual(harnessInventory({commands:[{name:"init"}]}),{commands:[{name:"init"}],agents:[],skills:[]});
  assert.deepEqual(harnessInventory(null),{commands:[],agents:[],skills:[]});
  // Codex lists its skills itself, so its menus leave them alone.
  assert.deepEqual(harnessInventory(null,null,{withSkills:false}),{commands:[],agents:[]});
});

test("an opened thread shows what its session listed over the harness's menus",()=>{
  const runtime={commands:[{name:"compact"}],agents:[{name:"build"},{name:"plan"}],skills:[{name:"pdf"}]};
  const providerMeta={
    available_commands_update:{commands:[{name:"review"}]},
    config_option_update:{configOptions:[],agents:[{name:"ask"}]},
    session_info_update:{title:"Fix tests"},
    initialize:{agentCapabilities:{}},
  };
  assert.deepEqual(harnessInventory(runtime,providerMeta),{commands:[{name:"review"}],agents:[{name:"ask"}],skills:[{name:"pdf"}]});
  assert.deepEqual(harnessInventory(null,{available_commands_update:{commands:"bad"}}),{commands:[],agents:[],skills:[]},"a malformed list is empty");
  assert.deepEqual(harnessInventory(runtime,"bad"),runtime,"malformed metadata leaves the harness's menus");
});

test("the Speed picker names what it changes for the harness",()=>{
  assert.equal(serviceTierPickerTitle("codex"),"Codex service tier");
  assert.equal(serviceTierPickerTitle("claude"),"Claude Code Fast mode");
  assert.equal(serviceTierPickerTitle("cursor"),"Cursor Fast mode");
  assert.match(serviceTierPickerTitle("native"),/^Speed. Standard runs at the usual speed and price. Fast uses OpenAI.s priority processing/);
  assert.match(serviceTierPickerTitle("native","anthropic"),/Anthropic.s fast mode.*about twice as much per token/);
  assert.equal(serviceTierPickerTitle("opencode"),"OpenAI processing speed tier");
});
