import { test, expect } from "@playwright/test";
import { mock } from "node:test";
import { join } from "node:path";
import { writeFile } from "node:fs/promises";
import { AgentRuntimeManager } from "../../src/agent-runtime-manager.mjs";
import { createGuiServer } from "../../src/gui-server.mjs";
import { TrebellStateStore } from "../../src/trebell-state.mjs";
import { onCleanup, scriptedAcp, select } from "../../tests/fixtures/scripted-acp.mjs";
import { openWindow } from "../../tests/fixtures/timeline-window.mjs";
import { hook } from "./helpers.js";

// The GUI chooses its own relay features. The page talks directly to it, with no stand-in socket or model call.
// An older window owns the prompt and a new one opens it while a header spans a tool call.
test("WIRE-RESUME-01: the GUI advertises its live readers, masks text across a tool and never prompts twice on reload",async({page})=>{
  const cleanup=[],scope={after:fn=>cleanup.push(fn)};
  const value="exampleValue1234567890ForTestsOnly";
  const say=text=>({update:{sessionUpdate:"agent_message_chunk",content:{type:"text",text}}});
  const list=(sessionUpdate,status)=>({update:{sessionUpdate,toolCallId:"list",kind:"execute",title:"ls",status,rawOutput:{stdout:"one.js\n",stderr:""}}});
  try{
    const fx=await scriptedAcp(scope,{
      initialize:{protocolVersion:1,agentCapabilities:{loadSession:true}},
      sessionNew:{sessionId:"gui-reader",configOptions:[select("mode","mode","agent",["agent","plan","ask"]),select("model","model","default",[["default","Auto"]])]},
      prompts:[{steps:[say("Example: bearer"),list("tool_call","in_progress"),list("tool_call_update","completed"),say(value),{waitForRelease:true},say(" is synthetic.")]}],
    });
    const env={...fx.env,TREBELL_HOME:join(fx.root,"home"),TREBELL_E2E_OFFLINE:"1",TREBELL_HISTORY_DISABLE_CLAUDE:"1"};
    const state=new TrebellStateStore(env);
    try{state.updateSettings({agentRuntime:"cursor",agentRuntimeInstanceId:"cursor-default",activeEnvironmentId:null,continueThreadsAfterRestart:false})}
    finally{state.close()}
    const manager=AgentRuntimeManager.prototype,childEnv=manager.childEnv;
    mock.method(manager,"probe",async instance=>({id:instance.id,name:instance.kind,available:instance.kind==="cursor",authenticated:true,version:"fixture"}));
    mock.method(manager,"models",async()=>({models:["default"],metadata:[{id:"default",name:"Auto"}]}));
    mock.method(manager,"executable",()=>process.execPath);
    mock.method(manager,"acpArgs",instance=>{expect(instance.kind).toBe("cursor");return [...fx.args]});
    mock.method(manager,"childEnv",function(instance,options){
      return {...childEnv.call(this,instance,options),TREBELL_ACP_SCENARIO:env.TREBELL_ACP_SCENARIO,TREBELL_ACP_LOG:env.TREBELL_ACP_LOG};
    });
    const gui=await createGuiServer({port:0,mock:true,mockAgentRelay:true,env,fetchFn:async()=>{throw new Error("No network in this test.")}});
    onCleanup(scope,()=>gui.close());
    const address=`127.0.0.1:${gui.server.address().port}`;
    const classic=await openWindow(`ws://${address}/api/agent/ws`);onCleanup(scope,()=>classic.close());
    const {thread:{id:threadId}}=await classic.request("thread/start",{cwd:fx.root,permissionProfile:"supervised"});
    const sent=[],received=[];
    page.on("websocket",ws=>{
      if(!ws.url().endsWith("/api/agent/ws"))return;
      ws.on("framesent",frame=>sent.push(JSON.parse(String(frame.payload))));
      ws.on("framereceived",frame=>received.push(JSON.parse(String(frame.payload))));
    });
    await page.goto(`http://${address}/next/thread/${threadId}`);
    const ready=async()=>{
      await expect(hook(page,"layout.shell")).toHaveAttribute("data-tb-connection","ready");
      const hello=received.filter(frame=>frame.result?.protocol===1).at(-1);
      expect(hello?.result.relayThreads).toEqual(["claude","cursor","grok","opencode","antigravity","muse"]);
      expect(hello?.result.harnessSends).toEqual(["native","claude","cursor","grok","opencode","antigravity","muse"]);
      // The thread can take a message here, and opening it still sends none.
      await expect(hook(page,"composer.model")).toContainText("Cursor");
      await expect(hook(page,"composer.input")).toBeVisible();
    };
    await ready();
    const {turn:{id:turnId}}=await classic.request("turn/start",{threadId,input:[{type:"text",text:"Show the sample."}]});
    const words=page.locator('[data-tb="turn.item"][data-tb-kind="textSegment"]');
    const live=async()=>{
      await expect(hook(page,"turn.working")).toHaveAttribute("data-tb-turn-id",turnId);
      await expect(words).toHaveText(["Example: Bearer","[redacted]"]);
      await expect(page.locator('[data-tb="turn.item"][data-tb-item-id="list"]')).toHaveCount(1);
      expect(JSON.stringify(received)).not.toContain(value);
    };
    try{await live();await page.reload();await ready();await live()}
    finally{await writeFile(fx.env.TREBELL_ACP_SCENARIO+".released","",{flag:"wx"})}
    await expect(hook(page,"turn.working")).toHaveAttribute("data-tb-state","ended");
    await expect(words).toHaveText(["[redacted] is synthetic."]);
    await hook(page,"turn.working").click();
    await expect(words).toHaveText(["Example: Bearer","[redacted] is synthetic."]);
    expect(JSON.stringify(received)).not.toContain(value);
    expect(sent.filter(msg=>msg.method==="trebell/thread/view").map(msg=>msg.params)).toEqual([{threadId},{threadId}]);
    expect(sent.filter(msg=>["thread/start","thread/resume","trebell/turn/submit","turn/start","turn/interrupt"].includes(msg.method))).toEqual([]);
    const log=await fx.log();
    expect(log.filter(msg=>msg.method==="session/new")).toHaveLength(1);
    expect(log.filter(msg=>msg.method==="session/prompt")).toHaveLength(1);
  }finally{
    try{for(const close of cleanup.reverse())await close()}finally{mock.restoreAll()}
  }
});
