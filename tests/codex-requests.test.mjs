// Codex's requests as the new UI's cards ask them, and the answers Codex gets (docs/ui-spec/15-wire.md WIRE-CODEX-02).
import test from "node:test";
import assert from "node:assert/strict";
import { codexUnanswered, codexWindowRequest } from "../src/codex-requests.mjs";
import { frameIssues } from "../src/ui-protocol/index.mjs";

const at={threadId:"th",turnId:"u1",itemId:"c1",startedAtMs:1};
const ask=(method,params)=>{const request=codexWindowRequest({method,params:{...at,...params}});assert.deepEqual(frameIssues({id:"agent-1",method:request.method,params:request.params},{from:"server"}),[]);return request};
const answers=(request,...given)=>given.map(value=>request.answer(typeof value==="string"?{decision:value}:value));

test("WIRE-CODEX-02: a command and a file change are asked as an approval of their step, and each answer goes back as Codex takes it",()=>{
  const command=ask("item/commandExecution/requestApproval",{command:"npm publish",cwd:"H:/work",reason:"It writes to the registry.",trebellSessionScope:"command"});
  assert.deepEqual(command.params,{threadId:"th",turnId:"u1",trebellRefusal:["note","stop"],reason:"It writes to the registry.",command:"npm publish",cwd:"H:/work",trebellSessionScope:"command",toolCall:{toolCallId:"c1",kind:"execute",title:"npm publish"}});
  assert.deepEqual(answers(command,"accept","acceptForSession","decline","cancel",{}),[{decision:"accept"},{decision:"acceptForSession"},{decision:"decline"},{decision:"decline"},{decision:"decline"}]);
  const network=ask("item/commandExecution/requestApproval",{networkApprovalContext:{host:"registry.npmjs.org",protocol:"https"}});
  assert.equal(network.params.networkApprovalContext.host,"registry.npmjs.org");
  const wider=ask("item/commandExecution/requestApproval",{command:"make",reason:"It links the other project.",additionalPermissions:{network:{enabled:true},fileSystem:{write:["H:/other"]}}});
  assert.deepEqual([wider.params.reason,wider.params.trebellAccess],["It links the other project.",["Use the network","Read and change H:/other"]]);
  const files=ask("item/fileChange/requestApproval",{trebellSessionScope:"fileChange",trebellFileChanges:[{path:"a.js",kind:"update",movePath:"b.js"}],trebellFileChangesMore:12});
  assert.deepEqual([files.params.trebellFileChanges,files.params.trebellFileChangesMore,files.params.toolCall],[[{path:"a.js",kind:"update",movePath:"b.js"}],12,{toolCallId:"c1",kind:"edit"}]);
  assert.deepEqual(answers(files,"accept","decline"),[{decision:"accept"},{decision:"decline"}]);
});

test("REQUEST-APPROVAL-01, WIRE-CODEX-02: a request for more access names each thing it asks for in plain words, and only a yes grants it, for the turn or the session",()=>{
  const permissions={network:{enabled:true},fileSystem:{read:["H:/data"],entries:[{access:"write",path:{type:"path",path:"H:/out"}},{access:"read",path:{type:"path",path:"H:/data"}}]}},request=ask("item/permissions/requestApproval",{cwd:"H:/work",permissions,reason:"To read the data."});
  assert.deepEqual([request.params.trebellTitle,request.params.reason,request.params.trebellAccess,request.params.command],["Additional access requested","To read the data.",["Use the network","Read H:/data","Read and change H:/out"],undefined]);
  // The places Codex names by what they are, a pattern, an entry that takes access away, and a right Trebell does not know.
  const special=(kind,subpath=null)=>({type:"special",value:{kind,subpath}}),access=permissions=>ask("item/permissions/requestApproval",{permissions}).params.trebellAccess;
  assert.deepEqual(access({network:{enabled:false},fileSystem:{globScanMaxDepth:3,entries:[{access:"read",path:special("root")},{access:"write",path:special("project_roots","docs")},{access:"write",path:special("tmpdir")},{access:"read",path:{type:"glob_pattern",pattern:"H:/logs/*.txt"}},{access:"write",path:{kind:"project_roots",subpath:null}},{access:"none",path:{type:"path",path:"H:/secret"}}]}}),
    ["Read every file on this computer","Read and change the project folder, in docs","Read and change the folder for temporary files","Read H:/logs/*.txt","Read and change the project folder"]);
  assert.deepEqual(access({macos:{accessibility:true}}),['macos: {"accessibility":true}']);assert.deepEqual(access({}),["Access that Codex does not name"]);
  assert.deepEqual(answers(request,"accept","acceptForSession","decline","cancel"),[{permissions,scope:"turn"},{permissions,scope:"session"},{permissions:{},scope:"turn"},{permissions:{},scope:"turn"}]);
});

test("WIRE-CODEX-02, LEDGER-REQ-59: an app's tool is asked with its app, its own words and values, and the choices of how long to remember that its server offers",()=>{
  const meta=persist=>({codex_approval_kind:"mcp_tool_call",connector_name:"Calendar",tool_title:"Create event",tool_params:{title:"Standup",guests:2},persist});
  const request=ask("mcpServer/elicitation/request",{serverName:"apps",mode:"form",message:"Create this event?",requestedSchema:{type:"object",properties:{}},_meta:meta(["session","always"])});
  assert.deepEqual([request.params.trebellTitle,request.params.reason,request.params.command],["Let Codex use Create event in Calendar?","Create this event?","guests: 2\ntitle: Standup"]);
  assert.deepEqual(request.params.approvalOptions.map(option=>option.decision),["decline","always","session","accept"]);
  assert.deepEqual(answers(request,"accept","session","always","decline",{}),[{action:"accept",content:null,_meta:null},{action:"accept",content:null,_meta:{persist:"session"}},{action:"accept",content:null,_meta:{persist:"always"}},{action:"decline",content:null,_meta:null},{action:"cancel",content:null,_meta:null}]);
  assert.deepEqual(ask("mcpServer/elicitation/request",{serverName:"apps",mode:"openai/form",message:"",requestedSchema:{},_meta:meta(undefined)}).params.approvalOptions.map(option=>option.decision),["decline","accept"],"no choice its server did not offer");
});

test("WIRE-CODEX-02: a form, a page to open and a device check of an MCP server each go as their own card, and a yes to the device check needs its proof",()=>{
  const form=ask("mcpServer/elicitation/request",{serverName:"docs",mode:"openaiForm",message:"Which?",environmentId:"local",requestedSchema:{type:"object",properties:{name:{type:"string"}}},_meta:null});
  assert.deepEqual([form.method,form.params],["mcpServer/elicitation/request",{threadId:"th",turnId:"u1",serverName:"docs",mode:"form",message:"Which?",requestedSchema:{type:"object",properties:{name:{type:"string"}}},_meta:null}]);
  assert.deepEqual(answers(form,{action:"accept",content:{name:"a"}},{action:"decline"},{}),[{action:"accept",content:{name:"a"},_meta:null},{action:"decline",content:null,_meta:null},{action:"cancel",content:null,_meta:null}]);
  const link=ask("mcpServer/elicitation/request",{serverName:"docs",mode:"url",message:"Sign in there.",url:"https://example.com/a",elicitationId:"e"});
  assert.equal(link.params.trebellLink,"https://example.com/a");assert.deepEqual(answers(link,"accept","decline"),[{action:"accept",content:null,_meta:null},{action:"decline",content:null,_meta:null}]);
  const check=ask("mcpServer/elicitation/request",{serverName:"docs",mode:"openai/userVerification",challenge:"abc",title:"Pay 10",description:"To Bob"});
  assert.deepEqual([check.verify,check.params.trebellTitle,check.params.reason],[{challenge:"abc",title:"Pay 10",description:"To Bob"},"Pay 10","To Bob"]);
  assert.deepEqual([check.answer({decision:"accept"},{credentialId:"k",signature:"s"}),check.answer({decision:"accept"},null),check.answer({decision:"accept"},{credentialId:"k"})].map(answer=>[answer.action,answer.content]),[["accept",{credentialId:"k",signature:"s"}],["cancel",null],["cancel",null]]);
});

test("WIRE-CODEX-02: Codex's questions keep their choices, say when only those answer them and when an answer is secret, and an unanswered one goes back empty",()=>{
  const request=ask("item/tool/requestUserInput",{isBlocking:true,questions:[{id:"a",header:"Where",question:"Which folder?",isOther:false,options:[{label:"src",description:"The code"}]},{id:"b",header:"Key",question:"The key?",isSecret:true,options:null}]});
  assert.deepEqual(request.params.questions,[{id:"a",header:"Where",question:"Which folder?",required:true,allowCustomAnswer:false,options:[{label:"src",description:"The code"}]},{id:"b",header:"Key",question:"The key?",required:true,secret:true,options:[]}]);
  assert.deepEqual(request.answer({answers:{a:{answers:["src"]},b:{answers:["x"]}}}),{answers:{a:{answers:["src"]},b:{answers:["x"]}}});assert.deepEqual(request.answer({answers:{}}),{answers:{}});
});

test("WIRE-CODEX-02: an older Codex's requests are asked the same way and answered in its own words, one nobody answers is refused, and an unknown one has no card",()=>{
  const old={conversationId:"th",callId:"c9",command:["npm","test"],cwd:"H:/work"},request=codexWindowRequest({method:"execCommandApproval",params:old});
  assert.deepEqual([request.params.threadId,request.params.command,request.params.toolCall.toolCallId],["th","npm test","c9"]);
  assert.deepEqual(answers(request,"accept","acceptForSession","decline"),[{decision:"approved"},{decision:"approved_for_session"},{decision:{denied:{rejection:"rejected by user"}}}]);
  assert.deepEqual([["item/commandExecution/requestApproval",{command:"x"}],["item/permissions/requestApproval",{permissions:{network:{enabled:true}}}],["mcpServer/elicitation/request",{serverName:"d",mode:"form",requestedSchema:{}}],["item/tool/requestUserInput",{questions:[]}],["currentTime/read",{}]].map(([method,params])=>codexUnanswered({method,params:{...at,...params}})),
    [{decision:"decline"},{permissions:{},scope:"turn"},{action:"cancel",content:null,_meta:null},{answers:{}},null]);
});
