// Claude Code reads what Trebell gave its thread: the files a message carried and the text Trebell extracted from its documents
// open where they are at every access level, each read's row names its file, every image goes with its name, and an image kind
// Claude Code does not take as a picture goes as its saved file, so a send never loses the message (tour CL-A1-3, CL-A1-2, CL-A1-15).
import test from "node:test";
import assert from "node:assert/strict";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { ClaudeAgentSession, claudeUserContent } from "../src/claude-agent-session.mjs";
import { withPromptImagePath, withPromptTextPath } from "../src/prompt-attachments.mjs";
import { fileUri } from "../src/file-uri.mjs";
import { claudeResult, scriptedClaudeSdk } from "./fixtures/scripted-claude-sdk.mjs";

// The project, and Trebell's home with its attachments folder outside it, as the tour had them.
const PROJECT=resolve(tmpdir(),"trebell-claude-attached","project");
const ATTACHMENTS=resolve(tmpdir(),"trebell-claude-attached","home","attachments");
const REPORT=join(ATTACHMENTS,"1730000000000-0a1b2c3d-harbor-report.docx");
const REPORT_TEXT=join(ATTACHMENTS,"5f0c1e2d3b4a59687766554433221100-harbor-report.docx.txt");
const OTHER_THREAD_TEXT=join(ATTACHMENTS,"9e8d7c6b5a4f3e2d1c0b9a8776655443-ledger.xlsx.txt");
const SQUARE=join(ATTACHMENTS,"1730000000001-1a2b3c4d-square.bmp");
const NUMBER=join(ATTACHMENTS,"1730000000002-2b3c4d5e-number-png.png");
const OUTSIDE=resolve(tmpdir(),"trebell-claude-attached","elsewhere","notes.txt");

// The parts the relay builds for a message with a document and a question (agent-relay acpPrompt).
function documentMessage(){
  return [
    withPromptTextPath({type:"resource_link",uri:fileUri(REPORT),name:"harbor-report.docx"},REPORT_TEXT),
    {type:"text",text:"What does the report say about the harbor?"},
  ];
}
async function claudeSession({permissionMode="supervised",turn,answers=[]}={}){
  const {sdk,calls}=scriptedClaudeSdk(turn?{turn}:{}),requests=[],updates=[];
  const session=new ClaudeAgentSession({cwd:PROJECT,sdk,permissionMode,onUpdate:({update})=>updates.push(update),onPermission:async request=>{requests.push(request);return answers.shift()??"decline"}});
  await session.start();
  return {session,calls,requests,updates,canUse:(...args)=>calls.at(-1).options.canUseTool(...args)};
}

test("a document's extracted text and the file itself are read without asking in Supervised, Auto-accept edits and Plan mode, and nothing else outside the project",async()=>{
  for(const [permissionMode,collaborationMode] of [["supervised","default"],["edits","default"],["auto","default"],["supervised","plan"],["read-only","default"]]){
    const {session,requests,canUse}=await claudeSession({permissionMode});
    session.setCollaborationMode(collaborationMode);
    await session.prompt(documentMessage());
    for(const file of [REPORT_TEXT,REPORT]){
      const read=await canUse("Read",{file_path:file},{toolUseID:"read-"+file.length,decisionReason:"Read outside the working directory"});
      assert.deepEqual([read.behavior,read.updatedInput],["allow",{file_path:file}],`${permissionMode}/${collaborationMode}: the thread's attachment ${file} is read`);
    }
    // A search kept to the extracted text reads that one file too; a search of the attachments folder is not of an attached file.
    assert.equal((await canUse("Grep",{pattern:"harbor",path:REPORT_TEXT},{toolUseID:"grep-1"})).behavior,"allow");
    assert.equal(requests.length,0,`${permissionMode}/${collaborationMode}: no card asks for a file the person attached`);
    if(collaborationMode==="default"&&permissionMode!=="read-only"){
      for(const [tool,input] of [["Read",{file_path:OUTSIDE}],["Read",{file_path:OTHER_THREAD_TEXT}],["Grep",{pattern:"x",path:ATTACHMENTS}]]){
        const refused=await canUse(tool,input,{toolUseID:"outside-"+tool});
        assert.equal(refused.behavior,"deny",`${permissionMode}: ${tool} ${JSON.stringify(input)} is still refused`);
        assert.equal(refused.message,"Not run: it is outside the project folder, which this access level does not allow.");
      }
    }
    await session.close();
  }
});

test("an ask rule of the person's that matches a read of an attachment still asks on its card",async()=>{
  const {session,requests,canUse}=await claudeSession({answers:["accept"]});
  await session.prompt(documentMessage());
  const rule={source:"projectSettings",toolName:"Read",ruleContent:"**/*.txt"};
  const read=await canUse("Read",{file_path:REPORT_TEXT},{toolUseID:"read-rule",matchedAskRule:rule,suggestions:[]});
  assert.equal(requests.length,1,"the person's own rule asks");
  assert.equal(read.behavior,"allow","and their answer decides it, not the outside-the-project refusal");
  await session.close();
});

test("an attachment from a steered message is read without asking too",async()=>{
  let release;const held=new Promise(resolve=>{release=resolve});
  const {session,requests,canUse}=await claudeSession({turn:async({message,emit})=>{if(message.priority!=="now"){await held;emit(claudeResult(message))}}});
  const running=session.prompt([{type:"text",text:"Start"}]);
  await new Promise(resolve=>setImmediate(resolve));
  await session.steer(documentMessage());
  assert.equal((await canUse("Read",{file_path:REPORT_TEXT},{toolUseID:"read-steer"})).behavior,"allow");
  assert.equal(requests.length,0);
  release();await running;await session.close();
});

test("each read's row names the file it reads: an attachment by its name, its extracted text as that document's text, a project file by its path there",async()=>{
  const {session,updates}=await claudeSession({turn:({message,emit})=>{
    emit({type:"assistant",parent_tool_use_id:null,uuid:"a-1",message:{id:"m-1",content:[
      {type:"tool_use",id:"read-text",name:"Read",input:{file_path:REPORT_TEXT}},
      {type:"tool_use",id:"read-doc",name:"Read",input:{file_path:REPORT,offset:401,limit:200}},
      {type:"tool_use",id:"read-src",name:"Read",input:{file_path:join(PROJECT,"src","app.js")}},
      {type:"tool_use",id:"read-out",name:"Read",input:{file_path:OUTSIDE}},
    ]}});
    emit(claudeResult(message));
  }});
  await session.prompt(documentMessage());
  const titles=Object.fromEntries(updates.filter(update=>update.sessionUpdate==="tool_call").map(update=>[update.toolCallId,update.title]));
  assert.deepEqual(titles,{
    "read-text":"Read the text of harbor-report.docx",
    "read-doc":"Read harbor-report.docx from line 401",
    "read-src":`Read ${join("src","app.js")}`,
    "read-out":`Read ${OUTSIDE}`,
  });
  await session.close();
});

// Re-pinned: a BMP that has a PNG goes as that picture (claude-bmp-stop-reopen.test.mjs); this one (two bytes) has none, so its line
// goes with a note that Claude Code cannot view it.
test("every image goes with its name, and a BMP goes as its saved file, so the message and its other images still reach Claude Code",async()=>{
  const png=withPromptImagePath({type:"image",mimeType:"image/png",data:"iVBORw0KGgo="},NUMBER);
  const bmp=withPromptImagePath({type:"image",mimeType:"image/bmp",data:"Qk0="},SQUARE);
  const content=claudeUserContent([png,bmp,{type:"text",text:"Which number is in each picture?"}]);
  assert.deepEqual(content,[
    {type:"text",text:`[Image attachment "number-png.png" at ${NUMBER}]`},
    {type:"image",source:{type:"base64",media_type:"image/png",data:"iVBORw0KGgo="}},
    {type:"text",text:`[Image attachment "square.bmp" at ${SQUARE}]`},
    {type:"text",text:"[The picture \"square.bmp\" is of a kind Claude Code cannot view, so it was not shown to you.]"},
    {type:"text",text:"Which number is in each picture?"},
  ]);
  // Sent: the question and the PNG reach Claude Code, and the BMP's saved file is one it may open where it is.
  const {session,calls,requests,canUse}=await claudeSession();
  await session.prompt([png,bmp,{type:"text",text:"Which number is in each picture?"}]);
  const sent=calls[0].inputs[0].message.content;
  assert.equal(sent.at(-1).text,"Which number is in each picture?");
  assert.equal(sent.filter(block=>block.type==="image").length,1);
  assert.equal((await canUse("Read",{file_path:SQUARE},{toolUseID:"read-bmp"})).behavior,"allow");
  assert.equal(requests.length,0);
  await session.close();
});
