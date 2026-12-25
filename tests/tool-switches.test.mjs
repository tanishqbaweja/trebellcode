// The two switches that keep Trebell's own browser and this computer from agents (docs/ui-spec/09-settings.md SETTINGS-ACCESS-01): what a
// project and a worktree take, what a new thread is given, and the calls of a Codex thread that was given the tools before. What Trebell
// Native asks a model is in relay-thread-tools.test.mjs.
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { codexWorld, texts, until } from "./fixtures/codex-world.mjs";
import { sharedRuntimeCapabilities } from "../src/runtime-capabilities.mjs";
import * as toolCatalog from "../src/shared-tool-catalog.mjs";
import { threadStartParams } from "../src/thread-start-params.mjs";
import { createTurnTools, threadStartWithout, toolsOff } from "../src/tool-switches.mjs";
import { TrebellStateStore } from "../src/trebell-state.mjs";

const website="Open the website https://example.com and press the button with the mouse.",browser="trebell_browser",computer="trebell_computer";

test("SETTINGS-ACCESS-01: a new thread that keeps a group from agents is started as from a window without it, for each harness that takes Trebell's tools",()=>{
  for(const agentRuntime of ["native","codex"])for(const taskText of [website,"Fix the parser."]){
    const start=(availability,projectless=false)=>threadStartParams({model:"m",provider:"p",agentRuntime,cwd:"/parser",projectless,permissionMode:"full",taskText,runtimeCapabilities:sharedRuntimeCapabilities(agentRuntime),toolCatalog,availability:{sourceControl:true,delegation:true,...availability}});
    const all=start({browser:true,computer:true});
    assert.equal(threadStartWithout(all,[]),all,"nothing is off, so nothing changes");
    assert.deepEqual(threadStartWithout(all,[browser]),start({browser:false,computer:true}));
    assert.deepEqual(threadStartWithout(all,[computer]),start({browser:true,computer:false}));
    assert.deepEqual(threadStartWithout(start({browser:true,computer:true},true),[browser,computer]),start({browser:false,computer:false},true));
  }
  // What a person's own client says beside the two sentences stays word for word.
  assert.deepEqual(threadStartWithout({developerInstructions:"Mine. Use trebell_browser for interactive pages. Yours."},[browser]),{developerInstructions:"Mine. Yours."});
  assert.deepEqual(toolsOff({agentBrowser:true,agentComputer:false}),[computer]);assert.deepEqual(toolsOff({}),[]);
});

test("SETTINGS-ACCESS-01 c: a project's own value counts before this computer's, also in a worktree Trebell made from it, whose copy of the settings is older",async t=>{
  const home=await mkdtemp(join(tmpdir(),"trebell-tool-switches-")),state=new TrebellStateStore({...process.env,TREBELL_HOME:home});
  t.after(async()=>{state.close?.();await rm(home,{recursive:true,force:true,maxRetries:8,retryDelay:100})});
  const parser=join(home,"parser"),tree=join(home,"parser-fix"),off=path=>state.toolsOffIn({path,environmentId:null});
  state.touchProject(parser,{environmentId:null});assert.deepEqual([off(parser),off(null)],[[],[]],"on as it comes");
  state.touchProject(tree,{environmentId:null,managedWorktree:{root:parser.replaceAll("\\","/"),branch:"fix"}});
  state.updateSettings({agentBrowser:false});state.updateProjectSettings(parser,null,{agentBrowser:true,agentComputer:false});
  assert.deepEqual([off(null),off(join(home,"elsewhere")),off(parser),off(tree)],[[browser],[browser],[computer],[computer]]);
  state.updateProjectSettings(parser,null,{},["agentBrowser","agentComputer"]);assert.deepEqual([off(parser),off(tree)],[[browser],[browser]]);
  state.updateEnvironmentDefaults("far",{agentBrowser:true});assert.deepEqual(state.toolsOffIn({path:"/srv/parser",environmentId:"far"}),[]);
  state.updateEnvironmentDefaults(null,{},["agentBrowser","harnessesOff"]);assert.deepEqual([off(null),state.settings().agentBrowser,state.settings().harnessesOff],[[],true,[]],"put back as it came");
  for(const agentBrowser of ["off",0,null])assert.throws(()=>state.updateSettings({agentBrowser}),{code:"setting-refused"});
});

test("SETTINGS-ACCESS-01: the value a turn began with holds until it ends, for that turn alone",()=>{
  let off=[];const tools=createTurnTools(()=>off),ask=(turnId,namespace=browser)=>tools.refusal({threadId:"t",turnId,namespace});
  tools.began("t","one");off=[browser];
  assert.equal(ask("one"),null);assert.deepEqual(ask("two"),{contentItems:[{type:"inputText",text:"Agent browser is only available in the desktop app."}],success:false});
  tools.ended("t");assert.equal(ask("one").success,false);assert.equal(ask("one",computer),null);assert.equal(ask("one","trebell_repo"),null);
  off=[computer];assert.equal(ask("one",computer).contentItems[0].text,"Computer use is only available in the Windows desktop app.");
});

test("SETTINGS-ACCESS-01 b: a Codex thread started with the browser has its calls answered by Trebell once the browser is kept from agents, a turn that runs keeps it, and a new thread is not given it",{timeout:90_000},async t=>{
  const open=(callId,then)=>({request:"item/tool/call",params:{callId,namespace:browser,tool:"open",arguments:{url:"https://example.com"}},then});
  const w=await codexWorld(end=>t.after(end),{scripts:{[website]:[{say:"Working.",phase:"commentary"},{wait:"go"},open("first","Opened ")],Again:[open("second","Refused ")]}}),window=await w.open();
  const desktopTools={browser:true,computer:true},answer=shot=>window.reply(shot.id,{success:true,contentItems:[{type:"inputText",text:"A page"}]});
  const groups=async()=>(await w.requests("thread/start")).map(({params})=>[params.dynamicTools.map(({name})=>name).filter(name=>[browser,computer].includes(name)),params.developerInstructions.includes("Use trebell_browser")]);
  const sent=await w.send(window,w.draft("m-1",w.project,{text:website,desktopTools})),{threadId}=sent;assert.equal(sent.state,"done",JSON.stringify(sent));assert.deepEqual(await groups(),[[[browser,computer],true]]);
  await window.waitFor(frame=>frame.method==="item/agentMessage/delta");await w.api("/api/settings",{agentBrowser:false});await w.release("go");
  answer(await until(()=>window.asked[0],"the window to be asked for a page"));assert.match(texts(await w.ended(window,sent.turnId)).at(-1)[1],/^Opened .*A page/);
  const next=await w.send(window,w.draft("m-2",{threadId},{text:"Again",desktopTools}));
  assert.match(texts(await w.ended(window,next.turnId)).at(-1)[1],/^Refused .*Agent browser is only available in the desktop app\..*"success":false/);assert.equal(window.asked.length,1,"no window was asked");
  await w.send(window,w.draft("m-3",w.project,{text:website+" ",desktopTools}));assert.deepEqual((await groups()).at(-1),[[computer],false]);
});
