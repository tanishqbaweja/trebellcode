import { test, expect } from "@playwright/test";
import { mock } from "node:test";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { AgentRuntimeManager } from "../../src/agent-runtime-manager.mjs";
import { AgentThreadStore } from "../../src/agent-thread-store.mjs";
import { CheckpointService } from "../../src/checkpoint-service.mjs";
import { createGuiServer } from "../../src/gui-server.mjs";
import { TrebellStateStore } from "../../src/trebell-state.mjs";
import { onCleanup, scriptedAcp, select } from "../../tests/fixtures/scripted-acp.mjs";
import { openWindow } from "../../tests/fixtures/timeline-window.mjs";
import { hook } from "./helpers.js";

// The page the GUI serves, on its own HTTP and agent sockets, with Trebell Native the app's harness. The project, the model list and the
// scripted Cursor are local to each test. Only a press in the page starts a turn, and it starts in Cursor.
const model="parser-fast",profile="cursor-default";
const say=(sessionUpdate,text)=>({update:{sessionUpdate,content:{type:"text",text}}});
const tool=(sessionUpdate,status,stdout)=>({update:{sessionUpdate,status,toolCallId:"check",kind:"execute",title:"Check parser",rawInput:{command:"check-parser"},rawOutput:{stdout,stderr:""}}});
const checks=[say("agent_thought_chunk","Find the right check."),say("agent_message_chunk","Checking the parser."),
  tool("tool_call","in_progress","first\n"),{waitForRelease:true},tool("tool_call_update","completed","first\nlast\n"),say("agent_message_chunk","The parser passed.")];

async function app(page,prompts,run,{thread=true}={}){
  const cleanup=[],scope={after:fn=>cleanup.push(fn)};
  const disabled=async()=>{throw new Error("The scripted harness needs no network or installed program.")};
  try{
    const fx=await scriptedAcp(scope,{
      initialize:{protocolVersion:1,agentCapabilities:{loadSession:true}},
      sessionNew:{configOptions:[select("mode","mode","agent",["agent","plan","ask"]),select("model","model",model,[[model,"Parser Fast"]]),select("effort","thought_level","low",["low","high"])]},prompts,
    });
    const cwd=join(fx.root,"parser");await mkdir(cwd);await writeFile(join(cwd,"parser.js"),"export const lines = 2;\n");
    const env={...fx.env,TREBELL_HOME:join(fx.root,"home"),TREBELL_E2E_OFFLINE:"1",TREBELL_HISTORY_DISABLE_CLAUDE:"1"};
    const state=new TrebellStateStore(env),store=new AgentThreadStore(env);
    let threadId=null;
    try{
      state.updateSettings({agentRuntime:"native",agentRuntimeInstanceId:"native-default",activeEnvironmentId:null,continueThreadsAfterRestart:false,modelProvider:"openai",
        defaultPermissionMode:"full",modelReasoningEfforts:{["cursor:openai:"+model]:"high",["native:openai:"+model]:"low"}});
      state.touchProject(cwd,{environmentId:null});
      if(thread){
        const made=store.create({runtime:"cursor",model,cwd,providerSessionId:"saved-session",providerMeta:{runtimeInstanceId:profile,environmentId:null,permissionProfile:"supervised"}});
        threadId=store.update(made.id,{runtimeInstanceId:profile}).id;
      }
    }finally{store.close();state.close()}
    const manager=AgentRuntimeManager.prototype;
    const status=async instance=>({id:instance.id,name:instance.kind,available:["cursor","native"].includes(instance.kind),authenticated:true,version:"fixture"});
    mock.method(manager,"probe",status);mock.method(manager,"recheck",status);
    mock.method(manager,"models",async instance=>{
      expect([instance.kind,instance.id]).toEqual(["cursor",profile]);
      return {models:[model],preferred:model,metadata:[{id:model,name:"Parser Fast",reasoningEfforts:["low","high"]}],source:"fixture"};
    });
    mock.method(manager,"executable",()=>process.execPath);
    mock.method(manager,"acpArgs",instance=>{expect(instance.kind).toBe("cursor");return [...fx.args]});
    mock.method(manager,"childEnv",()=>({...env}));
    mock.method(CheckpointService.prototype,"create",async function(body){return this.state.addCheckpoint({...body,id:"saved",root:body.cwd})});
    const gui=await createGuiServer({port:0,mock:true,mockAgentRelay:true,env,fetchFn:disabled,harnessRun:disabled});
    onCleanup(scope,()=>gui.close());
    const address=`127.0.0.1:${gui.server.address().port}`;
    const classic=await openWindow(`ws://${address}/api/agent/ws`);onCleanup(scope,()=>classic.close());
    const sent=[],writes=[];
    page.on("request",request=>{if(request.method()==="POST")writes.push(new URL(request.url()).pathname)});
    page.on("websocket",ws=>{
      if(ws.url().endsWith("/api/agent/ws"))ws.on("framesent",frame=>sent.push(JSON.parse(String(frame.payload))));
    });
    const release=()=>writeFile(fx.env.TREBELL_ACP_SCENARIO+".released","",{flag:"wx"});
    await run({fx,cwd,threadId,address,classic,sent,release,submits:()=>sent.filter(msg=>msg.method==="trebell/turn/submit").map(msg=>msg.params)});
    // Whatever the page did, the server was asked for nothing but its submits, and the app's own harness stayed as it was.
    expect(sent.filter(msg=>["thread/resume","thread/start","turn/start","thread/queue/add","turn/steer","turn/interrupt"].includes(msg.method))).toEqual([]);
    expect(writes.filter(path=>path==="/api/agent-runtimes")).toEqual([]);
    expect((await (await fetch(`http://${address}/api/settings`)).json()).agentRuntime).toBe("native");
  }finally{
    try{for(const close of cleanup.reverse())await close()}finally{mock.restoreAll()}
  }
}
const input=page=>hook(page,"composer.input"),send=page=>hook(page,"composer.send"),final=page=>page.locator('[data-tb="turn.item"][data-tb-phase="final"]');

test("COMPOSER-HARNESS-01: a message in an open Cursor thread runs one Cursor turn, shown live in order in every window and through a reload, while Trebell Native is the app's harness",async({page})=>{
  await app(page,[{steps:checks}],async({fx,threadId,address,classic,submits,release})=>{
    await page.goto(`http://${address}/next/thread/${threadId}`);
    await expect(input(page)).toBeFocused();await expect(hook(page,"composer.model")).toHaveText("Cursor, Parser Fast");
    await expect(hook(page,"composer.access")).toHaveAttribute("data-tb-access","supervised");
    await expect(hook(page,"composer.thinking")).toHaveAttribute("data-tb-level","high");
    expect(await fx.log(),"opening a thread starts nothing").toEqual([]);
    const text="Check the parser in this project.";
    await input(page).fill(text);await expect(send(page)).toHaveAttribute("data-tb-state","ready");await input(page).press("Enter");
    const step=page.locator('[data-tb="turn.item"][data-tb-item-id="check"]');
    const live=async()=>{
      await expect(hook(page,"turn.meta")).toContainText("Cursor, Parser Fast, Supervised");
      await expect(hook(page,"reasoning.line")).toHaveText("Find the right check.");
      await expect(hook(step,"step.tail")).toHaveText("first");
      await expect(hook(page,"turn.live")).toHaveAttribute("data-tb-step-id","check");
      await expect(page.locator('[data-tb="turn.item"][data-tb-kind="userMessage"]')).toHaveCount(1);
    };
    try{
      await live();const from=await hook(step,"step.clock").getAttribute("data-tb-clock");expect(Number(from)).toBeGreaterThan(0);
      await page.reload();await live();await expect(hook(step,"step.clock")).toHaveAttribute("data-tb-clock",from);
    }finally{await release()}
    await expect(hook(page,"turn.working")).toHaveAttribute("data-tb-state","ended");
    await expect(final(page)).toHaveText("The parser passed.");
    expect(submits()).toHaveLength(1);
    expect(submits()[0]).toMatchObject({target:{threadId},draft:{text},model,harness:"cursor",provider:null,permissionMode:"supervised",thinking:"high",followUp:null});
    const {params:{turn}}=await classic.waitFor(msg=>msg.method==="turn/completed"&&msg.params.threadId===threadId);
    expect(turn.status).toBe("completed");expect(turn.items.filter(item=>item.type==="userMessage").map(item=>item.clientId)).toEqual([submits()[0].clientMessageId]);
    expect(turn.items.filter(item=>item.type==="textSegment")).toEqual([]);
    const log=await fx.log();
    expect(log.filter(item=>item.method==="session/load").map(item=>item.params.sessionId)).toEqual(["saved-session"]);
    expect(log.filter(item=>item.method==="session/new")).toEqual([]);
    expect(log.filter(item=>item.method==="session/prompt")).toHaveLength(1);
  });
});

test("COMPOSER-HARNESS-02, COMPOSER-QUEUE-01: a new Cursor thread starts from Home, a message queued behind its first turn goes by itself, once and at its own access level, and both are there after a reload",async({page})=>{
  await app(page,[{steps:checks},{steps:[say("agent_message_chunk","The docs match.")]}],async({fx,cwd,address,submits,release})=>{
    await page.goto(`http://${address}/next/`);
    await hook(page,"start.harnessPicker").click();await page.locator('[data-tb="start.harness"][data-tb-harness="cursor"]').click();
    await expect(hook(page,"composer.model")).toHaveText("Cursor, Parser Fast");
    await input(page).fill("Check the parser.");await input(page).press("Enter");
    await expect(page).toHaveURL(/\/next\/thread\/.+/);await expect(hook(page,"turn.live")).toHaveAttribute("data-tb-step-id","check");
    try{
      await hook(page,"composer.access").click();await page.locator('[data-tb="composer.access.option"][data-tb-access="edits"]').click();
      await input(page).fill("Then check the docs.");await expect(send(page)).toHaveAttribute("data-tb-mode","queue");await input(page).press("Enter");
      await expect(hook(page,"queue.item")).toContainText("Then check the docs.");await expect(hook(page,"queue.sendNow")).toBeDisabled();
      expect((await fx.log()).filter(item=>item.method==="session/prompt")).toHaveLength(1);
    }finally{await release()}
    await expect(final(page)).toHaveText(["The parser passed.","The docs match."]);await expect(hook(page,"queue.item")).toHaveCount(0);
    const both=async()=>{
      await expect(page.locator('[data-tb="turn.item"][data-tb-kind="userMessage"]')).toHaveText(["Check the parser.","Then check the docs."]);
      await expect(hook(page,"turn.meta")).toHaveText(["Cursor, Parser Fast, Full access","Cursor, Parser Fast, Auto-accept edits"]);
    };
    await both();await page.reload();await both();
    expect(submits().map(params=>[params.harness,params.followUp,params.permissionMode,params.target.project?.path??null])).toEqual([["cursor",null,"full",cwd],["cursor","queue","edits",null]]);
    const prompts=(await fx.log()).filter(item=>item.method==="session/prompt").map(item=>JSON.stringify(item.params.prompt));
    expect(prompts).toHaveLength(2);expect(prompts.filter(text=>text.includes("Then check the docs."))).toHaveLength(1);
  },{thread:false});
});
