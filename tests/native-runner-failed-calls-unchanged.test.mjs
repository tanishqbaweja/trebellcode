import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { NativeAgentSession } from "../src/native-agent-session.mjs";
import { nativePolicyContext } from "../src/native-configuration.mjs";
import { createNativeToolExecutor } from "../src/native-tool-executor.mjs";

// Benchmarked Native is shipped Native. The turn-rows fixes change only what the model is told about a call that provably did not run:
// one whose approval wait ended without an answer (the relay closed, or the window could not answer it) and one sent to an MCP server
// that is not connected. The benchmark runner (benchmarks/harbor/trebell-native-runner.mjs: Full access, no approvals, no MCP servers)
// has neither, so every failed call it makes gets the result it got before: these digests were taken on bd39f4d0, before the change,
// and hold after it.
const digest=value=>createHash("sha256").update(JSON.stringify(value)).digest("hex");
const abortError=()=>Object.assign(new Error("This operation was aborted"),{name:"AbortError"});

// The runner's executor (native-harbor-run.mjs): Full access, no confirm and no MCP broker; its built-ins stand in here as a function that
// fails the way a command, a write or a process can.
function runnerExecutor(){
  return createNativeToolExecutor({
    root:"/workspace",repository:false,projectAvailable:true,environment:{},
    policyContext:nativePolicyContext({permissionProfile:"full",workspace:"/workspace",projectAvailable:true}),
    executeShared:async call=>{
      const command=call.arguments?.command;
      if(command==="missing")throw Object.assign(new Error("spawn missing ENOENT"),{code:"ENOENT"});
      if(command==="slow")throw abortError();
      if(command==="lost")throw new Error("Not connected");
      if(command==="reset")throw Object.assign(new Error("socket hang up"),{code:"ECONNRESET"});
      if(call.name==="write_file")return {success:false,error:"EACCES: permission denied, open '/workspace/locked.txt'"};
      return {exitCode:1,stdout:"",stderr:"1 failing"};
    },
  });
}
const RUNNER_CALLS=[
  {id:"c1",namespace:"trebell_terminal",name:"run",arguments:{command:"missing"}},
  {id:"c2",namespace:"trebell_terminal",name:"run",arguments:{command:"slow"}},
  {id:"c3",namespace:"trebell_terminal",name:"run",arguments:{command:"lost"}},
  {id:"c4",namespace:"trebell_terminal",name:"run",arguments:{command:"reset"}},
  {id:"c5",namespace:"trebell_workspace",name:"write_file",arguments:{path:"locked.txt",content:"x"}},
  {id:"c6",namespace:"trebell_terminal",name:"run",arguments:{command:"npm",args:["test"]}},
  {id:"c7",namespace:"trebell_terminal",name:"run",arguments:{command:"node",args:["-e","1"],shell:"bash"}},
  {id:"c8",namespace:"trebell_terminal",name:"run",arguments:{}},
  {id:"c9",namespace:"trebell_mcp",name:"call",arguments:{namespace:"mcp_docs",name:"search",arguments:{}}},
  {id:"c10",namespace:"trebell_nowhere",name:"run",arguments:{}},
];

test("the runner's failed calls give the model the results they gave before",async()=>{
  const executor=runnerExecutor(),results=[];
  for(const call of RUNNER_CALLS)results.push(await executor(call));
  if(process.env.TREBELL_PRINT_DIGESTS)console.log("results",JSON.stringify(results));
  assert.equal(digest(results),"60da1c6c9eba26a2c35e9e6a5f7d15358a5b0d614b33440b823a1ed18837de3a");
});

test("the runner's provider requests after failed calls are byte-identical",async()=>{
  const requests=[],executor=runnerExecutor();let turn=0;
  const tools=[{type:"namespace",name:"trebell_terminal",tools:[{name:"run"}]},{type:"namespace",name:"trebell_workspace",tools:[{name:"write_file"}]}];
  const session=new NativeAgentSession({
    cwd:"/workspace",provider:"openai",model:"gpt-test",tools,
    providerTurn:async request=>{
      requests.push(JSON.stringify(request));turn++;
      if(turn===1)return {id:"resp-1",provider:"openai",model:"gpt-test",text:"",toolCalls:[
        {id:"t1",namespace:"trebell_terminal",name:"run",arguments:'{"command":"missing"}'},
        {id:"t2",namespace:"trebell_terminal",name:"run",arguments:'{"command":"slow"}'},
        {id:"t3",namespace:"trebell_terminal",name:"run",arguments:'{"command":"lost"}'},
        {id:"t4",namespace:"trebell_workspace",name:"write_file",arguments:'{"path":"locked.txt","content":"x"}'},
      ],usage:{inputTokens:10,outputTokens:4,totalTokens:14}};
      return {id:"resp-"+turn,provider:"openai",model:"gpt-test",text:"The commands failed.",toolCalls:[],usage:{inputTokens:20,outputTokens:3,totalTokens:23}};
    },
    executeTool:(call,context)=>executor(call,context),initialMessages:[{role:"system",content:"Trebell Native system prompt."}],
  });
  await session.start({providerSessionId:"native_fixed",model:"gpt-test"});
  await session.prompt([{type:"text",text:"Run the checks and write locked.txt."}],{messageId:"user-1"});
  assert.ok(requests.length>=2);
  if(process.env.TREBELL_PRINT_DIGESTS)console.log("requests",requests.length,digest(requests));
  assert.equal(digest(requests),"f76aec21515a835f4f90eda9aedc454eb273574970f9919f7f6ef1a6de9197f7");
});
