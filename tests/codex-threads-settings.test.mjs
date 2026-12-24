// What Codex is asked for beside a person's message (docs/ui-spec/15-wire.md WIRE-CODEX-04), the whole way through the real server with a stand-in
// Codex (fixtures/codex-world.mjs).
import test from "node:test";
import assert from "node:assert/strict";
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { clean, codexWorld } from "./fixtures/codex-world.mjs";
import { codexModelOptions } from "../src/codex-model-options.mjs";
import { frameIssues } from "../src/ui-protocol/index.mjs";

const world=(t,scenario)=>codexWorld(end=>t.after(end),scenario),slow={timeout:90_000};
const params=async(w,method)=>(await w.requests(method)).map(entry=>entry.params);

test("WIRE-CODEX-04 a: a thread gives slow MCP servers time and a turn asks for a summary of the thinking, unless the person set either in Codex, has no servers, or Codex cannot say",slow,async t=>{
  const servers={linear:{command:"npx"}},GRACE=[{mcp_optional_startup_grace_ms:10_000}];
  for(const [name,scenario,config,summary] of [
    ["left open",{config:{mcp_servers:servers}},GRACE,["auto","auto"]],
    ["set by the person",{config:{mcp_servers:servers,mcp_optional_startup_grace_ms:0,model_reasoning_summary:"none"}},[undefined],[undefined,undefined]],
    ["no servers",{config:{}},[undefined],["auto","auto"]],
    ["not said",{configFails:"internal error"},[undefined],[undefined,undefined]],
  ]){
    const w=await world(t,scenario),window=await w.open(),sent=await w.send(window,w.draft("m-1",w.project)),{threadId}=sent;await w.ended(window,sent.turnId);
    const next=await w.send(window,w.draft("m-2",{threadId}));await w.ended(window,next.turnId);
    assert.deepEqual([(await params(w,"thread/start")).map(given=>given.config),(await params(w,"turn/start")).map(given=>given.summary)],[config,summary],name);
    // A thread opened again to go on has the same patience.
    await w.restart();const again=await w.open(),third=await w.send(again,w.draft("m-3",{threadId}));await w.ended(again,third.turnId);
    assert.deepEqual((await params(w,"thread/resume")).at(-1).config,config[0],name);clean(window,frameIssues);
  }
});

test("WIRE-CODEX-04 b: a recording goes as sound to a model that hears, and as a file its message names to one that does not, at a turn's start and into a running one",slow,async t=>{
  const w=await world(t,{modelFacts:{"gpt-6-astra":{inputModalities:["text","image","audio"]}},scripts:{Wait:[{wait:"go"},{say:"Done."}]}}),window=await w.open(),memo=join(w.cwd,"memo.mp3"),shot=join(w.cwd,"shot.png");
  for(const file of [memo,shot])await writeFile(file,"x");
  const attachments=[{path:memo,name:"memo.mp3",mime:"audio/mpeg",size:1},{path:shot,name:"shot.png",mime:"image/png",size:1}],files=input=>input.slice(1).map(part=>part.type),draft=(id,target,model,text)=>{const made=w.draft(id,target,{model,text});made.draft.attachments=attachments;return made};
  let target=w.project;
  for(const [index,[model,wanted]] of [["gpt-6-astra",["localAudio","localImage"]],["gpt-5.6-sol",["localImage"]]].entries()){
    const sent=await w.send(window,draft("m-"+index,target,model,"What is said?"));target={threadId:sent.threadId};const {items}=await w.ended(window,sent.turnId),{input}=(await params(w,"turn/start")).at(-1);
    assert.deepEqual(files(input),wanted,model);assert.match(input[0].text,/\[Audio attachment "memo\.mp3" at .*memo\.mp3\]/);
    assert.deepEqual(items[0].content.slice(1).map(part=>part.path),[memo,shot],"the person sees both files with their message");
  }
  const held=await w.send(window,w.draft("m-3",target,{model:"gpt-5.6-sol",text:"Wait"}));
  assert.equal((await w.send(window,{...draft("m-4",target,"gpt-5.6-sol","And this one"),followUp:"steer"})).step,"steer");assert.deepEqual(files((await params(w,"turn/steer")).at(-1).input),["localImage"]);
  await w.release("go");await w.ended(window,held.turnId);clean(window,frameIssues);
});

test("WIRE-CODEX-04 c: a chat another Codex app archived goes on and is copied here like any other, and one archived here stays so",slow,async t=>{
  const w=await world(t,{}),window=await w.open(),sent=await w.send(window,w.draft("m-1",w.project)),{threadId}=sent;await w.ended(window,sent.turnId);
  // Another app's archive: Codex's own copy says so, and Trebell has not heard of it.
  const archive=async()=>{await w.restart();const path=join(w.root,"threads",threadId+".json"),thread=JSON.parse(await readFile(path,"utf8"));await writeFile(path,JSON.stringify({...thread,archived:true}))};
  await archive();let again=await w.open();assert.equal((await again.request("thread/turns/list",{threadId,limit:5,sortDirection:"desc",itemsView:"full"})).data.length,1);
  assert.deepEqual(await params(w,"thread/unarchive"),[],"reading it changes nothing");
  const next=await w.send(again,w.draft("m-2",{threadId}));assert.equal((await w.ended(again,next.turnId)).status,"completed");assert.deepEqual(await params(w,"thread/unarchive"),[{threadId}]);
  await archive();again=await w.open();const copy=await again.request("thread/fork",{threadId});assert.notEqual(copy.thread.id,threadId);assert.equal((await params(w,"thread/unarchive")).length,2);
  await again.request("thread/archive",{threadId});await w.restart();const last=await w.open();await assert.rejects(last.request("thread/fork",{threadId}),/archived/);assert.equal((await params(w,"thread/unarchive")).length,2);
});

test("WIRE-CODEX-04 d: the security access an account may name shows among a model's options, and a turn names the one picked, and none otherwise",slow,async t=>{
  const w=await world(t,{modelFacts:{"gpt-6-astra":{availableAccessPrograms:{cyber:["standard","daybreakBlue"]}},"gpt-5.6-sol":{availableAccessPrograms:{cyber:["standard"]}}}}),window=await w.open();
  const {metadata}=await w.api("/api/models?harness=codex");assert.deepEqual(metadata.models.map(row=>[row.id,row.modelOptions]),[["gpt-6-astra",[{id:"cyberAccessProgram",label:"Security access",type:"select",choices:[{value:"standard",label:"Standard"},{value:"daybreakBlue",label:"Daybreak Blue"}],defaultValue:null}]],["gpt-5.6-sol",[]]]);
  let target=w.project;
  for(const [index,modelOptions] of [{cyberAccessProgram:"daybreakBlue"},{},{cyberAccessProgram:"daybreakRed"}].entries()){const sent=await w.send(window,{...w.draft("m-"+index,target),modelOptions});target={threadId:sent.threadId};await w.ended(window,sent.turnId)}
  assert.deepEqual((await params(w,"turn/start")).map(given=>given.cyberAccessProgram),["daybreakBlue",undefined,undefined],"only what the model offers goes");
  assert.deepEqual([codexModelOptions(null),codexModelOptions({availableAccessPrograms:{cyber:["daybreakRed"]}})[0].choices],[[],[{value:"daybreakRed",label:"Daybreak Red"}]]);
});
