import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { EMPTY_REPLY_AFTER_WORK_NOTE, runNativeAgentTurn } from "../src/native-agent-loop.mjs";
import { NativeAgentSession } from "../src/native-agent-session.mjs";
import { nativeProviderLoopOptions } from "../src/native-configuration.mjs";
import { nativeSystemPrompt } from "../src/native-system-prompt.mjs";

// The Anthropic lane's lean control (src/native-configuration.mjs nativeProviderLoopOptions): on Claude Opus 5.5 Native wrote 2.3 times
// Claude Code's output per request at the same effort and lost tries to replies that stayed empty after thinking was cut off. The lane
// drops the turn-36 checkpoint, the checkpoints a message's words start and the task-shaped prompt rules, and ends a worked turn on an
// empty reply instead of failing it. Every other lane must send what it sent before, byte for byte.

const READ_TOOLS=[{type:"namespace",name:"trebell_repo",tools:[{name:"search_code"}]}];
const TERMINAL_TOOLS=[{type:"namespace",name:"trebell_terminal",tools:[{name:"run"}]}];
const search=id=>({id,namespace:"trebell_repo",name:"search_code",arguments:'{"query":"evidence"}'});
const terminal=(id,command,args)=>({id,namespace:"trebell_terminal",name:"run",arguments:JSON.stringify({command,args})});
const developerSays=(requests,pattern)=>requests.some(request=>request.messages.some(message=>message.role==="developer"&&pattern.test(String(message.content||""))));

test("only the Anthropic lane has the lean control",()=>{
  assert.deepEqual(nativeProviderLoopOptions("anthropic"),{providerRefusalRecovery:true,providerThinkingReplay:true,turnBudgetCheckpoint:false,taskShapeCheckpoints:false,emptyReplyEndsWorkedTurn:true});
  // The other lanes, the JustWorker relay that speaks Anthropic's format included, keep exactly the options they had.
  for(const provider of ["openai","meta","justworker","fixture",null])assert.deepEqual(nativeProviderLoopOptions(provider),{providerRefusalRecovery:false,providerThinkingReplay:false},String(provider));
});

test("a 40-turn message on the Anthropic lane gets no turn-budget checkpoint, where the loop's default gives one at turn 36",async()=>{
  const run=async options=>{
    const requests=[],events=[];let turn=0;
    const result=await runNativeAgentTurn({
      model:"claude-opus-5-5",provider:"fixture",messages:[{role:"user",content:"Investigate the evidence and report the result."}],maxModelTurns:500,maxToolCalls:100,tools:READ_TOOLS,onEvent:event=>events.push(event),
      providerTurn:async request=>{requests.push(structuredClone(request));turn++;return turn<=40?{text:"",toolCalls:[search("read-"+turn)],usage:{}}:{text:"done",toolCalls:[],usage:{}}},
      executeTool:async()=>({success:true,matches:["evidence"]}),...options,
    });
    return {result,requests,events};
  };
  const lean=await run({turnBudgetCheckpoint:false});
  assert.equal(lean.result.text,"done");assert.equal(lean.result.modelTurns,41);
  assert.equal(lean.events.some(event=>event.name==="native.progress.turn_budget_checkpoint"),false);
  assert.equal(developerSays(lean.requests,/turn-budget checkpoint/i),false);
  const standard=await run({});
  assert.equal(standard.events.find(event=>event.name==="native.progress.turn_budget_checkpoint")?.data?.modelTurn,36);
});

test("on the Anthropic lane a planning task's words start no global-constraint planning checkpoint",async()=>{
  const run=async options=>{
    const requests=[],events=[];let turn=0;
    const result=await runNativeAgentTurn({
      model:"claude-opus-5-5",provider:"fixture",maxModelTurns:6,maxToolCalls:20,tools:TERMINAL_TOOLS,onEvent:event=>events.push(event),
      messages:[{role:"user",content:"Create a capacity-constrained production schedule that maximizes priority-order coverage while respecting inventory, due dates, shifts, downtime, and changeovers."}],
      providerTurn:async request=>{requests.push(structuredClone(request));turn++;return turn<=3?{text:"",toolCalls:[terminal("probe-"+turn,"node",["probe-"+turn+".mjs"])],usage:{}}:{text:"schedule complete",toolCalls:[],usage:{}}},
      executeTool:async()=>({exitCode:0,stdout:"source evidence"}),...options,
    });
    return {result,requests,events};
  };
  const lean=await run({taskShapeCheckpoints:false});
  assert.equal(lean.result.text,"schedule complete");
  assert.equal(lean.events.some(event=>event.name==="native.progress.global_constraint_planning_checkpoint"),false);
  assert.equal(developerSays(lean.requests,/global-constraint planning checkpoint/i),false);
  const standard=await run({});
  assert.equal(standard.events.filter(event=>event.name==="native.progress.global_constraint_planning_checkpoint").length,1);
});

test("on the Anthropic lane a batch of records to persist starts no commit checkpoint and no commit guard",async()=>{
  const run=async options=>{
    const events=[],executed=[];let turn=0;
    const result=await runNativeAgentTurn({
      model:"claude-opus-5-5",provider:"fixture",maxModelTurns:6,maxToolCalls:20,tools:TERMINAL_TOOLS,onEvent:event=>events.push(event),
      messages:[{role:"user",content:"For every queued item, use the authoritative rules and evidence logs to derive the correct result, then submit the complete batch to the remote portal."}],
      providerTurn:async()=>{
        turn++;
        if(turn<=3)return {text:"",toolCalls:[terminal("probe-"+turn,"node",["probe-"+turn+".mjs"])],usage:{}};
        if(turn===4)return {text:"",toolCalls:[terminal("submit","psql",["-c","INSERT INTO outputs(id) VALUES (1),(2)"])],usage:{}};
        return {text:"submitted",toolCalls:[],usage:{}};
      },
      executeTool:async call=>{executed.push(call.id);return {exitCode:0,stdout:"ok"}},...options,
    }).catch(error=>({error}));
    return {result,events,executed};
  };
  const lean=await run({taskShapeCheckpoints:false});
  assert.equal(lean.result.text,"submitted");assert.deepEqual(lean.executed,["probe-1","probe-2","probe-3","submit"]);
  assert.equal(lean.events.some(event=>event.name==="native.progress.global_constraint_planning_checkpoint"),false);
  // The loop's default reads the same words as a batch to audit and holds the write back.
  const standard=await run({});
  assert.equal(standard.events.find(event=>event.name==="native.progress.global_constraint_planning_checkpoint")?.data?.mode,"batch_evidence_commit");
  assert.equal(standard.executed.includes("submit"),false);
});

test("on the Anthropic lane a turn whose tools ran ends with a note when the model's replies stay empty",async()=>{
  const run=options=>{
    const events=[];let turn=0;
    return runNativeAgentTurn({
      model:"claude-opus-5-5",provider:"fixture",messages:[{role:"user",content:"Fix the failing check in src/a.mjs."}],tools:READ_TOOLS,onEvent:event=>events.push(event),
      providerTurn:async()=>{turn++;return turn===1?{text:"",toolCalls:[search("read-1")],finishReason:"tool_calls",usage:{}}:{text:"",toolCalls:[],finishReason:"stop",usage:{}}},
      executeTool:async()=>({success:true,matches:["evidence"]}),...options,
    }).then(result=>({result,events}));
  };
  const {result,events}=await run({emptyReplyEndsWorkedTurn:true});
  assert.equal(result.text,EMPTY_REPLY_AFTER_WORK_NOTE);assert.equal(result.toolCalls,1);assert.equal(result.modelTurns,3);
  assert.equal(events.filter(event=>event.name==="native.model.empty_completion").length,1,"the recovery note comes first");
  assert.equal(events.filter(event=>event.name==="native.model.empty_completion_ended").length,1);
  assert.equal(events.filter(event=>event.name==="native.turn.completed").length,1);
  assert.deepEqual(result.messages.at(-1),{role:"assistant",content:EMPTY_REPLY_AFTER_WORK_NOTE,toolCalls:[]});
  // Off, as on every other lane, the same turn fails.
  await assert.rejects(()=>run({}),error=>error?.code==="native_empty_completion");
  // With no tool work there is nothing in the workspace to keep, so the lane fails the turn too.
  await assert.rejects(()=>runNativeAgentTurn({
    model:"claude-opus-5-5",provider:"fixture",messages:[{role:"user",content:"finish the task"}],emptyReplyEndsWorkedTurn:true,
    providerTurn:async()=>({text:"",toolCalls:[],finishReason:"stop",usage:{}}),executeTool:async()=>"",
  }),error=>error?.code==="native_empty_completion");
});

test("the Anthropic lane's system prompt is the lean one, and every other provider's is unchanged",()=>{
  const tools=[{name:"trebell_workspace"},{name:"trebell_terminal"},{name:"trebell_repo"}];
  const full=nativeSystemPrompt({tools,permissionMode:"full"}),lean=nativeSystemPrompt({tools,permissionMode:"full",provider:"anthropic"});
  for(const provider of ["openai","meta","justworker","fixture",null])assert.equal(nativeSystemPrompt({tools,permissionMode:"full",provider}),full,String(provider));
  for(const gone of ["Do not add or run tests unless","Testing, smoke-check, benchmark, and verification guidance below","authoritative fixtures, configuration, schemas, or data files","separately named thresholds","finite planning, scheduling","scientific, quantitative, or data-analysis tasks","live migrations, failovers","quantitative acceptance metric is evaluated over hidden","Map each reported symptom or invariant"]){
    assert.ok(full.includes(gone),"the full prompt has: "+gone);assert.equal(lean.includes(gone),false,"the lean prompt drops: "+gone);
  }
  assert.match(lean,/\n- Run the project's existing checks when they help confirm a change\. Do not create or modify repository tests, test fixtures, or test data unless the user or the repository's instructions ask for them\.\n/);
  assert.match(lean,/\n- For debugging tasks, treat comments inside suspect implementation code as hypotheses rather than authoritative specifications\.\n/);
  assert.match(lean,/\nFinish directly with a concise change summary, the verification actually performed, and any unresolved risk\./);
  for(const kept of ["Inspect relevant state before non-trivial edits","Fix the cause, not only the instance","Every symptom or surface named","preserve existing externally visible contracts","Claim success only from Trebell evidence","Respect Trebell policy and permission decisions","Prefer direct work over unnecessary planning","Time-box broad discovery","- Permission profile: full.","Capabilities available in this thread:","Use the exposed repository tools"])assert.ok(lean.includes(kept),"kept: "+kept);
  assert.ok(lean.length<full.length/2,`${lean.length} of ${full.length} characters`);
});

test("a session gives each provider its own lane prompt when the thread moves between them, and leaves a caller's own text alone",()=>{
  const inputs={tools:[{name:"trebell_workspace"}],permissionMode:"supervised",projectless:false};
  const lean=nativeSystemPrompt({...inputs,provider:"anthropic"}),full=nativeSystemPrompt(inputs);
  assert.notEqual(lean,full,"the two lanes' prompts differ");
  const session=new NativeAgentSession({provider:"anthropic",model:"claude-opus-5-5",systemPromptInputs:inputs,initialMessages:[{role:"system",content:lean}],providerTurn:async()=>({text:"ok",toolCalls:[],usage:{}}),executeTool:async()=>null});
  assert.equal(session.messages[0].content,lean);
  session.setProvider("openai");assert.equal(session.messages[0].content,full);
  session.setProvider("meta");assert.equal(session.messages[0].content,full);
  session.setProvider("anthropic");assert.equal(session.messages[0].content,lean);
  const own=new NativeAgentSession({provider:"anthropic",model:"claude-opus-5-5",systemPromptInputs:inputs,initialMessages:[{role:"system",content:"A caller's own system text."}],providerTurn:async()=>({text:"ok",toolCalls:[],usage:{}}),executeTool:async()=>null});
  own.setProvider("openai");assert.equal(own.messages[0].content,"A caller's own system text.");
});

test("the app's relay and the benchmark runner both give the system prompt their provider and its inputs",async()=>{
  const [relay,runner]=await Promise.all(["src/agent-relay.mjs","benchmarks/harbor/native-harbor-run.mjs"].map(path=>readFile(new URL("../"+path,import.meta.url),"utf8")));
  assert.match(relay,/nativeSystemPrompt\(\{tools,permissionMode:effectivePermissionMode,projectless,provider:thread\.providerMeta\?\.modelProvider\|\|state\?\.settings\?\.\(\)\.modelProvider\|\|null\}\)/);
  assert.match(relay,/systemPromptInputs:\{tools,permissionMode:effectivePermissionMode,projectless\}/);
  assert.match(runner,/nativeSystemPrompt\(\{tools,permissionMode:"full",projectless:false,provider\}\)/);
  assert.match(runner,/systemPromptInputs:\{tools,permissionMode:"full",projectless:false\}/);
});
