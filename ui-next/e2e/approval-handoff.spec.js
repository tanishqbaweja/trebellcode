import { test, expect } from "@playwright/test";
import { acpRelay, scriptedAcp, select } from "../../tests/fixtures/scripted-acp.mjs";
import { bridgeToRelay, routeNativeModels } from "./relay-bridge.js";
import { hook } from "./helpers.js";

// A command named by a scripted permission request is never executed. Check the actual round trip from
// each harness's choices to the button that was pressed and back to the option id the harness offered.
for(const kind of ["cursor","grok","antigravity"])test(`LEDGER-REQ-15: ${kind} keeps its own approval order, warnings and choice through handoff`,async({page})=>{
  const cleanups=[],scope={after:fn=>cleanups.push(fn)};
  try{
    const warning="This choice affects later commands in the conversation.";
    const once={optionId:"once-id",kind:"allow_once",name:"Run this check"};
    const no={optionId:"reject-id",kind:"reject_once",name:"Leave it out"};
    const session={optionId:"session-id",kind:"allow_always",name:"Keep allowing checks",_meta:{"agy.security.warning":{message:warning}}};
    const options=kind==="cursor"?[no,once,session]:[session,once,no];
    const toolCall={toolCallId:"inspect",title:"Check parser",kind:"execute",rawInput:{command:"check-parser --report"}};
    const method="session/request_permission";
    const fx=await scriptedAcp(scope,{
      initialize:{protocolVersion:1,agentCapabilities:{loadSession:true}},
      sessionNew:{sessionId:"approval-session",configOptions:kind==="cursor"?[select("mode","mode","agent",["agent","plan","ask"]),select("model","model","default",[["default","Auto"]])]:
        kind==="antigravity"?[select("mode","mode","default",["default","auto_edit","yolo"])]:[]},
      prompts:[{steps:[
        {update:{sessionUpdate:"agent_message_chunk",content:{type:"text",text:"Checking the options."}}},
        {request:{method,params:{sessionId:"$sessionId",toolCall,options}}},
        {update:{sessionUpdate:"agent_message_chunk",content:{type:"text",text:"The choice arrived."}}},
      ]}],
    });
    const relay=await acpRelay(scope,kind,fx,{harnessTextSegments:[kind]});
    const {thread}=await relay.rpc("thread/start",{cwd:fx.root,permissionProfile:"supervised"});
    const bridge=await bridgeToRelay(page,{wsUrl:relay.url});await routeNativeModels(page);
    await page.goto(`/next/thread/${thread.id}`);
    await expect.poll(()=>bridge.sent("thread/turns/list").length).toBe(1);
    const original=relay.next(frame=>frame.method==="item/tool/requestApproval");
    const {turn}=await relay.rpc("turn/start",{threadId:thread.id,input:[{type:"text",text:"Check the parser."}]});
    const ask=await original;expect(ask.params.threadId).toBe(thread.id);expect(bridge.requests()).toEqual([]);
    relay.ws.close();
    const card=hook(page,"turn.request"),line=hook(page,"turn.working");
    await expect(card).toHaveAttribute("data-tb-request-id",ask.id);
    await expect(card).toHaveAttribute("data-tb-turn-id",turn.id);
    await expect(line).toHaveAttribute("data-tb-state","waiting");
    const names=options.filter(option=>kind!=="grok"||option!==session).map(option=>option.name);
    await expect(hook(card,"request.option")).toHaveText([...names,"Cancel this request"]);
    await expect(hook(card,"request.command")).toHaveText(toolCall.rawInput.command);
    if(kind==="grok")await expect(card).not.toContainText(warning);else await expect(card).toContainText(warning);
    const pick=kind==="antigravity"?no:once;
    await card.getByRole("button",{name:pick.name,exact:true}).click();
    await expect(line).toHaveAttribute("data-tb-state","ended");
    await expect(card).toHaveText("Answered: "+pick.name);
    expect(bridge.sent(undefined).filter(frame=>frame.id===ask.id)).toEqual([{id:ask.id,result:{decision:pick===no?"decline":"accept"}}]);
    const log=await fx.log();
    expect(log.filter(entry=>entry.reply===method).map(entry=>entry.message.outcome.optionId)).toEqual([pick.optionId]);
    expect(log.filter(entry=>entry.method==="session/prompt")).toHaveLength(1);
    for(const name of ["thread/resume","thread/start","turn/start","turn/interrupt","thread/queue/list","trebell/turn/submit"])expect(bridge.sent(name),name).toEqual([]);
  }finally{for(const close of cleanups.reverse())await close()}
});
