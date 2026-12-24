import { test, expect } from "@playwright/test";
import { writeFile } from "node:fs/promises";
import { acpRelay, scriptedAcp, select } from "../../tests/fixtures/scripted-acp.mjs";
import { bridgeToRelay, routeNativeModels } from "./relay-bridge.js";
import { hook } from "./helpers.js";

// A scripted agent runs on a real loopback relay. An older window starts the turn, two new pages watch the same
// command as it runs and neither can start another process. No model or system command runs inside the fixture.
test("WIRE-RESUME-01: a Cursor turn stays live through a fresh page with its original clock and one copy of each stretch",async({page})=>{
  const cleanups=[],scope={after:step=>cleanups.push(step)};
  try{
    const say=(sessionUpdate,text)=>({update:{sessionUpdate,content:{type:"text",text}}});
    const tool=(sessionUpdate,status,stdout)=>({update:{sessionUpdate,kind:"execute",title:"ls",toolCallId:"list",status,rawOutput:{stdout,stderr:""}}});
    const fx=await scriptedAcp(scope,{
      initialize:{protocolVersion:1,agentCapabilities:{loadSession:true}},
      sessionNew:{sessionId:"test-cursor",configOptions:[select("mode","mode","agent",["agent","plan","ask"]),select("model","model","default",[["default","Auto"]])]},
      prompts:[{steps:[say("agent_thought_chunk","Check the file names."),say("agent_message_chunk","Looking in the folder."),
        tool("tool_call","in_progress","one.js\n"),{waitForRelease:true},tool("tool_call_update","completed","one.js\ntwo.js\n"),say("agent_message_chunk","Found two files.")]}],
    });
    const relay=await acpRelay(scope,"cursor",fx,{harnessTextSegments:["cursor"]});
    const {thread}=await relay.rpc("thread/start",{cwd:fx.root,permissionProfile:"supervised"});
    const bridge=await bridgeToRelay(page,{wsUrl:relay.url});
    await routeNativeModels(page);
    const url=`/next/thread/${thread.id}`;
    await page.goto(url);
    await expect(hook(page,"conv")).toHaveAttribute("data-tb-thread-id",thread.id);
    await expect.poll(()=>bridge.sent("thread/turns/list").length).toBe(1);
    const command=page.locator('[data-tb="turn.item"][data-tb-item-id="list"]');
    const words=page.locator('[data-tb="turn.item"][data-tb-kind="textSegment"]');
    const {turn}=await relay.rpc("turn/start",{threadId:thread.id,input:[{type:"text",text:"List the files"}]});
    const running=async()=>{
      await expect(command).toHaveAttribute("data-tb-state","running");
      await expect(hook(command,"step.tail")).toHaveText("one.js");
      await expect(hook(page,"reasoning.line")).toHaveText("Check the file names.");
      await expect(words).toHaveText(["Looking in the folder."]);
      await expect(hook(page,"turn.working")).toHaveAttribute("data-tb-turn-id",turn.id);
      await expect(hook(page,"turn.meta")).toContainText("Cursor");
      await expect(hook(page,"composer.input")).toHaveCount(0);
      await expect(hook(page,"turn.live")).toHaveAttribute("data-tb-step-id","list");
      await expect(hook(page,"turn.live")).toContainText("ls");
    };
    await running();
    const clock=await hook(command,"step.clock").getAttribute("data-tb-clock");
    expect(Number(clock)).toBeGreaterThan(0);
    await hook(page,"turn.working").click();
    await expect(command).toHaveCount(0);
    await expect(hook(page,"turn.live")).toHaveAttribute("data-tb-step-id","list");
    await hook(page,"turn.working").click();
    await expect(command).toBeVisible();
    await page.reload();await running();
    await expect(hook(command,"step.clock")).toHaveAttribute("data-tb-clock",clock);
    await hook(command,"step.toggle").click();
    await expect(hook(command,"step.output")).toContainText("one.js");
    await writeFile(fx.env.TREBELL_ACP_SCENARIO+".released","",{flag:"wx"});
    await expect(hook(page,"turn.working")).toHaveAttribute("data-tb-state","ended");
    await expect(hook(page,"turn.live")).toHaveCount(0);
    await expect(words).toHaveText(["Found two files."]);
    await hook(page,"turn.working").click();
    await expect(words).toHaveText(["Looking in the folder.","Found two files."]);
    await expect(hook(command,"step.output")).toHaveJSProperty("textContent","one.js\ntwo.js");
    await expect(page.locator('[data-tb="turn.item"][data-tb-kind="agentMessage"]')).toHaveCount(0);
    expect(bridge.sent("trebell/thread/view").map(read=>read.params)).toEqual([{threadId:thread.id},{threadId:thread.id}]);
    for(const method of ["thread/resume","thread/start","turn/start","thread/queue/list","trebell/turn/submit"])expect(bridge.sent(method),method).toEqual([]);
    const log=await fx.log();
    expect(log.filter(entry=>entry.method==="session/new")).toHaveLength(1);
    expect(log.filter(entry=>entry.method==="session/prompt")).toHaveLength(1);
  }finally{
    for(const close of cleanups.reverse())await close();
  }
});

test("CONV-STEP-01, CONV-STEP-03 d: a harness's tool reads as running under the name it came with, takes its better name and its kind on the same row while it runs, and one the turn's end left running reads done",async({page})=>{
  const cleanups=[],scope={after:step=>cleanups.push(step)};
  try{
    const command="node -e \"console.log('tour')\"",grok={version:1,name:"run_terminal_command",kind:"execute",namespace:"grok_build",label:"Run Command",read_only:false};
    const fx=await scriptedAcp(scope,{
      initialize:{protocolVersion:1,agentCapabilities:{loadSession:true}},
      sessionNew:{sessionId:"test-grok"},
      prompts:[{steps:[
        {update:{sessionUpdate:"tool_call",toolCallId:"call-run",title:"run_terminal_command",rawInput:{command,description:"Print the tour"},_meta:{"x.ai/tool":grok}}},
        {waitForRelease:"name"},
        {update:{sessionUpdate:"tool_call_update",toolCallId:"call-run",kind:"execute",title:`Execute \`${command}\``,rawInput:{variant:"Bash",command,description:"Print the tour",is_background:false},_meta:{"x.ai/tool":{...grok,input:{command}}}}},
        {waitForRelease:"end"},
        {update:{sessionUpdate:"tool_call_update",toolCallId:"call-run",status:"completed",rawOutput:{type:"Bash",output:[...Buffer.from("tour\n")],output_for_prompt:"exit: 0\ntour\n",exit_code:0,command,truncated:false,signal:null,timed_out:false}}},
        {update:{sessionUpdate:"tool_call",toolCallId:"call-read",title:"read_file",rawInput:{path:"greet.py"},status:"in_progress"}},
        {waitForRelease:"finish"},
        {update:{sessionUpdate:"agent_message_chunk",content:{type:"text",text:"It printed tour."}}},
      ]}],
    });
    const relay=await acpRelay(scope,"grok",fx,{harnessTextSegments:["grok"]});
    const go=name=>writeFile(fx.env.TREBELL_ACP_SCENARIO+".released-"+name,"",{flag:"wx"});
    const {thread}=await relay.rpc("thread/start",{cwd:fx.root,permissionProfile:"full"});
    const bridge=await bridgeToRelay(page,{wsUrl:relay.url});
    await routeNativeModels(page);
    await page.goto(`/next/thread/${thread.id}`);
    await expect.poll(()=>bridge.sent("thread/turns/list").length).toBe(1);
    await relay.rpc("turn/start",{threadId:thread.id,input:[{type:"text",text:"Print the tour"}]});
    const steps=page.locator('[data-tb="turn.item"]:has([data-tb="step.toggle"])'),run=page.locator('[data-tb-item-id="call-run"]'),read=page.locator('[data-tb-item-id="call-read"]');
    await expect(hook(run,"step.label")).toHaveText("run_terminal_command");
    await expect(run).toHaveAttribute("data-tb-state","running");
    const key=await run.getAttribute("data-tb-row-id"),clock=await hook(run,"step.clock").getAttribute("data-tb-clock");
    await run.evaluate(row=>{window.__tbRun=row});
    await go("name");
    await expect(hook(run,"step.label")).toHaveText(`Execute \`${command}\``);
    await expect(run).toHaveAttribute("data-tb-kind","commandExecution");
    await expect(run).toHaveAttribute("data-tb-state","running");
    await expect(run).toHaveAttribute("data-tb-row-id",key);
    await expect(hook(run,"step.clock")).toHaveAttribute("data-tb-clock",clock);
    expect(await run.evaluate(row=>row===window.__tbRun),"the same row, renamed in place").toBe(true);
    await expect(steps).toHaveCount(1);
    await go("end");
    await expect(run).toHaveAttribute("data-tb-state","done");
    await expect(read).toHaveAttribute("data-tb-state","running");
    await expect(steps).toHaveCount(2);
    // The turn ends without the read's end: its row settles with the turn.
    await go("finish");
    const line=hook(page,"turn.working");
    await expect(line).toHaveAttribute("data-tb-outcome","finished");
    await expect(line).toHaveAttribute("data-tb-steps","2");
    await line.click();
    await hook(page,"turn.group").click();
    await expect(read).toHaveAttribute("data-tb-state","done");
    await hook(run,"step.toggle").click();
    await expect(hook(run,"step.command"),"opened, the line it really ran").toHaveText(command);
    await expect(hook(run,"step.output")).toHaveText("tour");
  }finally{
    for(const close of cleanups.reverse())await close();
  }
});

test("REQUEST-FORM-01: a live viewer takes over a typed ACP form and the scripted harness gets the exact answer",async({page})=>{
  const cleanups=[],scope={after:step=>cleanups.push(step)};
  try{
    const method="mcpServer/elicitation/request";
    const params={sessionId:"$sessionId",threadId:"not-the-owner",message:"Prepare the review board.",requestedSchema:{
      type:"object",required:["board","copies"],properties:{board:{type:"string",title:"Board"},copies:{type:"integer",title:"Copies",minimum:1}},
    }};
    const fx=await scriptedAcp(scope,{
      initialize:{protocolVersion:1,agentCapabilities:{loadSession:true}},
      sessionNew:{sessionId:"board-session",configOptions:[select("mode","mode","agent",["agent","plan","ask"]),select("model","model","default",[["default","Auto"]])]},
      prompts:[{steps:[
        {update:{sessionUpdate:"agent_thought_chunk",content:{type:"text",text:"Check the settings."}}},
        {request:{method:"session/elicitation",params}},
        {update:{sessionUpdate:"agent_message_chunk",content:{type:"text",text:"Ready for review."}}},
      ]}],
    });
    const relay=await acpRelay(scope,"cursor",fx,{harnessTextSegments:["cursor"]});
    const {thread}=await relay.rpc("thread/start",{cwd:fx.root,permissionProfile:"supervised"});
    const bridge=await bridgeToRelay(page,{wsUrl:relay.url});
    await routeNativeModels(page);
    await page.goto(`/next/thread/${thread.id}`);
    await expect(hook(page,"harness.relayThread")).toContainText("Cursor");
    await expect.poll(()=>bridge.sent("thread/turns/list").length).toBe(1);
    const original=relay.next(frame=>frame.method===method);
    const {turn}=await relay.rpc("turn/start",{threadId:thread.id,input:[{type:"text",text:"Set up a board."}]});
    const request=await original;
    expect(request.params).toMatchObject({threadId:thread.id,mode:"form",_meta:{trebell_source:"acp"}});
    await expect(hook(page,"reasoning.line")).toHaveText("Check the settings.");
    expect(bridge.requests()).toEqual([]);
    relay.ws.close();
    await expect.poll(()=>bridge.requests()).toEqual([request]);
    const view=hook(page,"turn.request"),line=hook(page,"turn.working");
    await expect(view).toHaveAttribute("data-tb-request-id",request.id);
    await expect(view).toHaveAttribute("data-tb-state","waiting");
    await expect(view).toHaveAttribute("data-tb-kind","form");
    await expect(view).toHaveAttribute("data-tb-turn-id",turn.id);
    await expect(line).toHaveAttribute("data-tb-state","waiting");
    await expect(view).toContainText(params.message);
    await expect(hook(page,"composer.input")).toHaveCount(0);
    const content={board:"review-452",copies:3};
    await view.getByRole("textbox").fill(content.board);
    await view.getByRole("spinbutton").fill(String(content.copies));
    await hook(view,"form.submit").press("Enter");
    await expect(line).toHaveAttribute("data-tb-state","ended");
    await expect(hook(page,"reasoning.line")).toHaveCount(0);
    await expect(view).toHaveText("Answered");
    await expect(view).toHaveAttribute("data-tb-turn-id",turn.id);
    const result={action:"accept",content,_meta:null},log=await fx.log();
    expect(log.filter(entry=>entry.reply==="session/elicitation").map(entry=>entry.message)).toEqual([result]);
    expect(log.filter(entry=>entry.method==="session/prompt")).toHaveLength(1);
    expect(bridge.sent(undefined).filter(frame=>frame.id===request.id)).toEqual([{id:request.id,result}]);
    expect(bridge.sent("trebell/thread/view").map(read=>read.params)).toEqual([{threadId:thread.id}]);
    for(const name of ["thread/resume","thread/start","turn/start","turn/interrupt","thread/queue/list","trebell/turn/submit"])expect(bridge.sent(name),name).toEqual([]);
  }finally{
    for(const close of cleanups.reverse())await close();
  }
});
